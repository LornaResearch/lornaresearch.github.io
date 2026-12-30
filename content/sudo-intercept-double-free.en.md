This bug is in the sudo binary itself, the setuid root one that runs every time you type `sudo`.

Memory gets freed once, then read and freed again: a use-after-free followed by a double free, in a root process, and the command sudo just launched decides when it happens. I never got more than a crash out of it, and I'll explain why. How it got there is the interesting part: a small, sensible fix from 2023 that created a bug in a code path nobody was looking at.

It's **CVE-2026-155025**. No root shell at the end, so don't get your hopes up.

## What intercept mode does

By default, sudo checks the command you ask for, runs it, and that's it. If that command starts other programs (a shell running a script, `make` calling the compiler…), sudo never sees them.

Since 1.9.8, two options change that. `log_subcmds` logs every program the command runs, and the `INTERCEPT` tag goes further: each of those programs has to be allowed by sudoers too. sudo has two ways of doing this:

- dso :: sudo preloads a small library, `sudo_intercept.so`, into the command. It hooks `execve()` and asks the front end for permission over a socket whose number is in `SUDO_INTERCEPT_FD`.
- trace :: sudo watches the command with `ptrace` and seccomp, and stops it on every `execve()`. Linux only.

> On Linux, `trace` is the default when it is available, so you have to set `intercept_type=dso` yourself to use the library. On FreeBSD and the other systems, there is no ptrace back end: **dso is the only option**, and it is what you get as soon as you turn on `log_subcmds` or `INTERCEPT`.

## One closure, two owners

I found it while going through pointer lifetimes in the root front end, looking for objects stored in two places at once: the kind where one side frees the object and the other side never hears about it. The intercept closure turned out to be one of those.

Both back ends keep the state of a conversation in a `struct intercept_closure`: the socket, a read buffer, the command being checked, its arguments and environment. The first one is created by `intercept_setup()`, and the exec code stores it in `ec->intercept`:

*src/exec_pty.c (same thing in exec_nopty.c)*

```c
ec->intercept = intercept_setup(intercept_sv[0], ec->evbase, details);
```

In dso mode, the event loop also drives that closure. Once the library says hello, a pointer to it is stored in a global, `accept_closure`. And if anything goes wrong on the socket, `intercept_cb()` closes the connection and frees the closure:

*src/exec_intercept.c - intercept_cb()*

```c
if (!success)
    intercept_connection_close(closure);   /* closes the fd, resets, free(closure) */
```

`ec->intercept` isn't updated. Todd explained it in his reply: before the ptrace code, the closure was private to the intercept code, and `accept_closure` was the only place it was stored. The ptrace work added a second pointer to the same object, and the code that frees it only knows about the first.

## The bug: freed, then cleaned up again

When the command finishes, sudo tears everything down with `intercept_cleanup()`. Here it is before the fix:

*src/exec_intercept.c - intercept_cleanup(), before the fix*

```c
if (accept_closure != NULL) {
    /* DSO-based intercept. */
    intercept_connection_close(accept_closure);
    accept_closure = NULL;
} else if (ec->intercept != NULL) {
    /* ptrace-based intercept. */
    intercept_closure_reset(ec->intercept);
    free(ec->intercept);
    ec->intercept = NULL;
}
```

Read the two comments, then look at the conditions. The code doesn't check which back end is in use. It guesses: if `accept_closure` is set, it must be dso; otherwise, if `ec->intercept` is set, it must be ptrace.

Now picture dso mode where the very first exchange fails, before the hello is done. The closure was freed by `intercept_connection_close()`. `accept_closure` was never set, since we never got that far. But `ec->intercept` still points to the freed memory. So the guess goes wrong, and sudo runs the ptrace branch:

1. `intercept_closure_reset()` reads the fields of a closure that was already freed (`buf`, `command`, `run_argv`, `run_envp`, `listen_sock`), frees what they point to and closes the socket: **use-after-free**.
1. `free(ec->intercept)` frees the closure a second time: **double free**.

That branch was added in March 2023 by `c61306e58`, "Plug a memory leak with ptrace-based intercept", which shipped in 1.9.14. The ptrace closure was never freed, so the commit frees it at the end, which is a fair fix. It just didn't account for `ec->intercept` also holding a dso closure that might already be gone.

## Triggering it

All it takes is for the first exchange to fail. I found two easy ways.

**A static binary.** A statically linked program never loads `sudo_intercept.so`, so it never says hello. When it exits, the front end reads EOF on the socket, the first exchange fails, and the closure is freed. Any static binary allowed by a rule will do, even a harmless one:

*sudoers*

```
Defaults log_subcmds, intercept_type=dso     # just log_subcmds on FreeBSD
testuser ALL=(root) NOPASSWD: /usr/local/bin/staticprog
```

*Output*

```
$ sudo /usr/local/bin/staticprog
static ran
free(): double free detected in tcache 2
Aborted (core dumped)
```

**A command that talks too early.** The command can also write garbage on `SUDO_INTERCEPT_FD`. Four bytes of `0xff` are enough: the front end reads them as a message length of 4 GB, refuses it, and frees the closure right away. The interesting part is that the command keeps running, and it doesn't have to be root:

*sudoers*

```
Defaults log_subcmds, intercept_type=dso
testuser ALL=(bob) NOPASSWD: /usr/local/bin/earlyfree
```

*Output*

```
$ sudo -u bob /usr/local/bin/earlyfree
sudo: client request too large: 4294967295
child exiting
free(): double free detected in tcache 2
Aborted (core dumped)
```

So a process running as `bob` decides when a `free()` happens inside the root front end, and the dangling pointer stays there until the command exits. When I first saw that, I thought I had something much bigger.

On Linux, glibc spots the second `free()` and kills the process. That costs you the real exit status (sudo returns 134), and with `log_exit_status` the `EXIT=` line never makes it to the logs. On FreeBSD, jemalloc doesn't complain: everything looks fine and exits with 0. Turn on jemalloc's junk filling and the cleanup pass reads garbage pointers out of the freed closure and segfaults, so it really does read freed memory.

## Can you do more than crash it?

I spent most of my time on this question. For a use-after-free to become something nastier, the freed memory has to be handed out again, between the first free and the cleanup, to an allocation whose content you control. Then the cleanup would free pointers you chose.

The closure is 192 bytes. I watched every allocation in the front end between the two frees, under gdb on Linux and with DTrace on FreeBSD, in every setup I could think of: plain `log_subcmds`, I/O logging, `use_pty`, compressed logs, `!log_passwords`. The result was always the same: the freed chunk is never reused. For a remote log server, I checked the client code instead: it rounds its buffers up to powers of two (128, 256…), so they never land in the closure's size class. The front end mostly sits waiting for the command, and nothing it allocates in the meantime is the right size with content the command controls.

And since nobody reuses the memory, the fields the cleanup reads are the ones the first reset already cleared (`NULL`, `-1`). The second reset does nothing, and the second `free()` is caught by glibc. On Linux, you get a clean crash, not controlled corruption.

> So: a real memory-safety bug in a setuid root process, reachable with a default config on FreeBSD as soon as you log subcommands. What I could actually show is a crash and a lost exit record. I didn't find a path to code execution, which doesn't mean there isn't one.

## The fix

In my report, I suggested checking the back end in the cleanup. Todd went for what he called the belt-and-suspenders approach, and fixed it in three places at once:

*508b5673d - intercept_cleanup(), after the fix*

```
if (ISSET(ec->details->flags, CD_USE_PTRACE)) {
    /* ptrace-based intercept. */
    if (ec->intercept != NULL) {
        intercept_closure_reset(ec->intercept);
        free(ec->intercept);
    }
} else {
    /* DSO-based intercept. */
    if (accept_closure != NULL) {
        intercept_connection_close(accept_closure);
        accept_closure = NULL;
    }
}
ec->intercept = NULL;
```

- the cleanup stops guessing and checks which back end is actually running;
- ec->intercept is always cleared, whatever happens;
- intercept_connection_close() clears accept_closure when it frees that closure.

*508b5673d - intercept_connection_close()*

```
    intercept_closure_reset(closure);
+   if (closure == accept_closure)
+       accept_closure = NULL;
    free(closure);
```

One detail: his first version compared the pointers right after the `free()`. It works in practice, but in C the value of a freed pointer is technically indeterminate, so I suggested moving the check up. His answer: "You never know what a modern C compiler might do". Fair enough. I retested his patch, then the final commit, in my lab: both triggers exit cleanly, as root and as `bob`, and `INTERCEPT` is still enforced with both dso and trace.

## Timeline

- Mar 2023 :: c61306e58 adds the ptrace cleanup branch (sudo 1.9.14)
- Dec 14, 2026 :: bug found, reproduced on Linux and on a FreeBSD VM
- Dec 14, 2026 :: reported privately to the maintainer, by email
- Dec 16, 2026 :: maintainer's patch retested on my side, one nit sent back
- Dec 16, 2026 :: fix pushed upstream (508b5673d)
- Dec 17, 2026 :: CVE-2026-155025 assigned by VulnCheck

Affected versions: 1.9.14 to 1.9.17p2. The VulnCheck advisory says 1.9.9, but the faulty branch only showed up in 1.9.14: before that, the cleanup only knew about `accept_closure`. The fix will ship in the next release.

I didn't expect this part: Todd told me another researcher had reported something similar a bit earlier, and he hadn't had time to look at it yet. The commit credits both of us, Ronny "rnocx" Nordstrand and me, and so does the CVE, which Ronny requested. We found it independently, so I suspect this code will get more attention.

## Thanks and references

Thanks to **Todd C. Miller** for the quick fix and for letting me write this up, and to Ronny Nordstrand, who found it first.

- Advisory :: [VulnCheck - CVE-2026-155025](https://www.vulncheck.com/advisories/sudo-1.9.9-through-1.9-17p2-double-free-via-dso-based-intercept-cleanup)
- Fix :: [sudo-project/sudo@508b567](https://github.com/sudo-project/sudo/commit/508b5673d73d3caece10ccc3ab46297e34337763)
- Origin :: [sudo-project/sudo@c61306e](https://github.com/sudo-project/sudo/commit/c61306e58)
