## Why this article

What I enjoy most right now is taking the PoCs of the latest Linux vulnerabilities and rewriting them in a language other than the original. Not to publish them: to understand them. There is something unique about the exercise. When I have to reimplement every syscall, every data structure, every timing constraint, I cannot just skim the code. I have to understand *why* each line is there.

Spring 2026 was particularly busy on the Linux kernel front. Within a few weeks, five distinct bugs were published, all sharing one striking property: the kernel writes into its own read-only files, without touching the disk, without a race condition, without memory corruption in the classic sense. Copyfail first, in April. Then the dirty frag family in May: four variants of the same primitive. And pintheft, which gets to the same result by a completely different path.

This article is my synthesis of what I learned by diving into each of these exploits. I did not discover any of them: credit goes to Theori / Xint Code for copyfail, to V4bel for dirty frag, and to Aaron Esau / V12 for dirtydecrypt, fragnesia and pintheft. My contribution is the unified analysis.

![This is fine: the kernel decrypting straight into its own page cache](/images/articles/dirty-frag-pagecache/meme-fine.en.webp)
*The general vibe of this bug family*

## The Linux page cache: why it matters

Linux keeps an in-RAM copy of file contents, which it calls the **page cache**. Each file is represented by a `struct address_space` that indexes `struct page` objects: 4096-byte blocks matching the file's pages on disk.

When a process reads a file, the kernel loads the page from disk into that cache, then serves reads from the in-memory copy. On the next read, the kernel serves straight from the cache without touching the disk. That is what makes file access fast.

> **The key point:** modifying the page cache does not modify the file on disk. The normal write path goes through the kernel's dirty page tracking, which eventually calls the filesystem routines (ext4_writepage, etc.). Writing directly into a cached `struct page` bypasses that path entirely.

This detail is crucial for every exploit that follows. When the kernel modifies the page cache of `/usr/bin/su`, the file on disk stays intact. An `md5sum` or an antivirus scan of the disk will see nothing. But the next time a process runs `su`, the kernel loads the ELF from the page cache, and runs the shellcode.

An `echo 1 | tee /proc/sys/vm/drop_caches` or a reboot evicts the modified pages and restores the clean state from disk. The exploitation lives entirely in memory, with no persistence.

*Checking page cache vs disk*

```
# Sur disque, le fichier est intact
sha256sum /usr/bin/su
# ab12... (hash original)

# Mais la lecture depuis le page cache retourne le shellcode
dd if=/usr/bin/su bs=1 count=8 skip=120 2>/dev/null | xxd
# 00000000: 31ff 31f6 31c0 b06a  1.1.1..j  <- shellcode injecté

# Après drop_caches
echo 1 > /proc/sys/vm/drop_caches
sha256sum /usr/bin/su
# ab12... (identique, le disque n'a pas bougé)
```

## splice() and vmsplice(): the shared plumbing

`splice(2)` is a Linux syscall that moves data between a file descriptor and a pipe *without copying*. When the source is a regular file, the kernel does not copy the bytes: it just adds a reference to the file's page cache to the pipe's buffer list.

Concretely, a `struct pipe_buffer` in the pipe holds a `struct page*` pointer to the source file's page cache. No copy, just a reference. Several descriptors can share the same page at the same time.

*splice(): zero copy into a pipe*

```
int file_fd = open("/usr/bin/su", O_RDONLY);
int pipe_fds[2];
pipe(pipe_fds);

// La page cache de /usr/bin/su[offset] est maintenant
// référencée dans le pipe, sans copie.
// pipe_buffer[0].page pointe vers la struct page du fichier.
off_t off = 0;
splice(file_fd, &off, pipe_fds[1], NULL, 4096, SPLICE_F_MOVE);
```

`vmsplice(2)` does the reverse: it maps user memory into a pipe. In the dirty frag exploits, it is used to inject the packet header (ESP or RxRPC) into the pipe ahead of the file page, so the kernel sees a coherent network packet followed by a payload that is really page cache.

> **The direct consequence:** when that pipe is then sent into a network socket or a crypto interface (AF_ALG), the kernel builds an skb or a scatterlist whose fragments point at those same cache pages. If the subsystem encrypts or decrypts that data in place, it writes the result straight into the source file's page cache.

![Two Spider-Men pointing at each other: pipe_buffer.page and skb.frags[0].page](/images/articles/dirty-frag-pagecache/spiderman-pointing.webp)
*Two references, one struct page: that is the primitive*

## CVE-2026-31431: copyfail (AF_ALG / authencesn)

Copyfail is chronologically the first of this wave, published by Taeyang Lee and the Theori / Xint Code team in April 2026. It is the one that put me on the trail of the whole family.

The bug lives in `algif_aead`, the socket interface of the kernel crypto subsystem (`AF_ALG`). In 2017, an optimization was added to allow in-place AEAD decryption: when the source and destination data sit in the same memory segment, there is no need to copy. The problem: when the data arrives through a `splice()` from a file, that memory segment *is* a page of the page cache. The same page ends up in both the source AND destination scatterlists of the AEAD operation. Decryption writes into the page cache.

### The concrete mechanism

The exploit uses the `authencesn(hmac(sha256),cbc(aes))` algorithm through `AF_ALG`. Each iteration goes like this: set up a decryption operation with known associated data (4 bytes "AAAA" + 4 bytes of payload = 8 bytes in total), then splice the target file's page at the wanted offset into the `op_fd` socket. The kernel decrypts in place, and the 4 controlled bytes land in the page cache.

*copyfail: one write iteration (inline C in the bash script)*

```
// Ouvrir l'interface AF_ALG AEAD
int alg_fd = socket(AF_ALG, SOCK_SEQPACKET, 0);
struct sockaddr_alg sa = {
    .salg_family = AF_ALG,
    .salg_type   = "aead",
    .salg_name   = "authencesn(hmac(sha256),cbc(aes))",
};
bind(alg_fd, &sa, sizeof(sa));
setsockopt(alg_fd, SOL_ALG, ALG_SET_KEY, key, 40);
setsockopt(alg_fd, SOL_ALG, ALG_SET_AEAD_AUTHSIZE, NULL, 4);

int op_fd = accept4(alg_fd, 0, 0, 0);

// sendmsg : données d'association + 4 octets de payload voulus
sendmsg(op_fd, &mhdr, MSG_MORE);

// splice : page cache du fichier cible à l'offset i
loff_t off = 0;
splice(file_fd, &off,  pipe[1], NULL, i + 4, 0);
splice(pipe[0], NULL, op_fd,   NULL, i + 4, 0);

// Le noyau "déchiffre" en place -> écrit dans le page cache
// Le disque est intact.
```

### Why authencesn and not just aes or hmac

A detail worth noting: it is the combined AEAD algorithm `authencesn(hmac(sha256),cbc(aes))` that reaches the vulnerable code path in algif_aead. AES-CBC decryption alone is not enough. The reason is that the optimized 2017 in-place path only applies to AEAD operations: avoiding the source-to-destination scatterlist copy in that case is precisely why the optimization was introduced. It is also why the module-level mitigation (blacklisting algif_aead) blocks the exploit without touching the rest of the kernel crypto subsystems.

**Characteristics**

- **Deterministic**: 4 bytes per trigger, as many triggers as needed
- **Target**: any readable SUID binary
- **Architectures**: x86_64, aarch64, i386, arm
- **Required modules**: algif_aead, authencesn, hmac, cbc
- **Affected kernels**: 4.14 (August 2017) to mainline April 2026
- **Patch**: commit a664bf3d603d (revert of the 2017 in-place optimization)

> **Historical reach:** copyfail is probably the bug of this wave with the largest exposure. Nine years of vulnerable kernels, every major distribution confirmed at disclosure. Distro backports started arriving around April 29, 2026.

## The bug dirty frag shares: a missing skb_cow_data()

![Drake: no to skb_cow_data() before writing, yes to decrypting straight into the page cache of /usr/bin/su](/images/articles/dirty-frag-pagecache/meme-drake.en.webp)
*The Linux kernel's reasoning, 2017 to 2026 edition*

From here on we are in the dirty frag family, published by V4bel and the V12 team in May 2026. Four CVEs, four different paths, one identical bug: before modifying an skb's data in place (decryption, header removal...), kernel code must call `skb_cow_data()`.

That function checks whether the skb's data fragments are shared with other references and, if so, makes a private copy before modifying them. When the page arrived through a `splice()` from a file, it is indeed shared: it belongs to the file's page cache and to the network skb at the same time. Without that check, decryption runs on the shared page, and writes into the page cache.

*Before the patch (XFRM example): no skb_cow_data()*

```
// net/xfrm/xfrm_input.c - AVANT patch CVE-2026-43284
static int xfrm_input(struct sk_buff *skb, ...)
{
    // ICI : skb->data pointe potentiellement vers le page cache
    // Aucun check de partage avant modification
    err = x->type->input(x, skb);  // déchiffrement en place -> écrit le page cache
}
```

*After the patch: copy if shared*

```
static int xfrm_input(struct sk_buff *skb, ...)
{
    // Copie les données si le buffer est partagé
    err = skb_cow_data(skb, 0, &trailer);
    if (err < 0) return err;
    err = x->type->input(x, skb);  // déchiffrement sur la copie
}
```

> **Why four subsystems?** Because XFRM, RxRPC and TCP ULP each have their own packet processing path, written by different teams. Each one reimplemented its own in-place decryption logic. Each one forgot the same check. This is not an isolated bug: it is a missing pattern.

## CVE-2026-43284: dirty frag, XFRM / ESP-in-UDP path

The first dirty frag path uses the XFRM subsystem (the kernel's IPsec framework) in ESP-in-UDP transport mode. The idea is to install Security Associations through `NETLINK_XFRM` and encode the wanted payload directly in the fields of those SAs.

### The seq_hi trick

Each SA stores an ESN replay state that includes the `seq_hi` field. While decrypting an ESP packet, the kernel updates that state by writing `seq_hi` into the skb's data buffer, which is actually the file's page cache. By carefully choosing that value for each SA, the attacker controls exactly which 4 bytes get written, and where.

*Installing 48 SAs: each seq_hi encodes 4 bytes of shellcode*

```
// 48 SAs pour écrire 192 octets (4 octets par SA)
for i in range(48):
    spi    = 0xDEADBE10 + i
    seq_hi = (shellcode[i*4+0] << 24 |
              shellcode[i*4+1] << 16 |
              shellcode[i*4+2] <<  8 |
              shellcode[i*4+3])
    install_xfrm_sa(spi=spi, seq_hi=seq_hi)

# Ensuite, pour chaque SA :
# vmsplice(esp_header) + splice(file[offset+i*4]) -> pipe -> UDP socket
# XFRM déchiffre en place -> écrit seq_hi à l'offset i*4 dans le page cache
```

### The namespace problem

Installing XFRM SAs requires `CAP_NET_ADMIN`. The exploit gets around that with `CLONE_NEWUSER | CLONE_NEWNET`: inside an isolated user+network namespace, the unprivileged user automatically gets `CAP_NET_ADMIN` over their own namespace. It is a perfectly legitimate use of namespaces, with no privilege needed on the host side.

**Characteristics**

- **Deterministic**: 48 triggers, 4 bytes each, 192 bytes in total
- **Target**: /usr/bin/su (ELF shellcode in the page cache)
- **Required modules**: esp4, esp6 (autoloaded)
- **Namespaces**: CLONE_NEWUSER + CLONE_NEWNET
- **Upstream patch**: lists.openwall.net/netdev/2026/05/06/112

## CVE-2026-43500: dirty frag, RxRPC / rxkad path

The second path uses `AF_RXRPC`, the kernel's AFS/RxRPC subsystem, with the rxkad security layer based on fcrypt, an old 8-byte block cipher inherited from Kerberos v4. What struck me most in this path is that it does not touch /usr/bin/su at all: it targets /etc/passwd.

### rxkad_verify_packet_1() and in-place decryption

`rxkad_verify_packet_1()` decrypts the payload of an incoming RxRPC packet with PCBC(fcrypt). If that payload comes from a splice() of the page cache, it writes into the page cache of /etc/passwd. The goal is to turn `root:x:0:0:...` into `root::0:0:GGGGGG:/root:/bin/bash` (empty password). Three 8-byte writes at offsets 4, 6 and 8, deliberately overlapping (last write wins).

### Brute forcing the fcrypt keys offline

fcrypt is a 16-round Feistel cipher with 56 effective bits. It was never designed to resist modern attacks. For each 8-byte block to write, you look for a key K such that `fcrypt_decrypt(C, K) = P`, where C is the file's current content at that offset and P is the wanted content.

The brute force runs on every core with a PRNG (splitmix64) seeded differently per worker. The predicates are deliberately loose (looking for K_A such that decrypt(C, K_A)[0:2] == "::"), so each attempt succeeds with probability 1/65536, not 1/2^56. In practice, a few seconds on modern hardware.

An important detail: PCBC(fcrypt) with a zero IV on a single block reduces to `fcrypt_decrypt(C, K)` alone. That is exactly what `rxkad_verify_packet_1()` does. Understanding that by reading the kernel's `crypto/fcrypt.c` is essential to see why the offline brute force works and why three triggers are enough.

**Characteristics**

- **Deterministic**: 3 fixed triggers after the offline brute force
- **Target**: /etc/passwd (passwordless root)
- **Prerequisite**: offline fcrypt brute force (a few seconds)
- **Required module**: rxrpc (autoloaded)
- **Namespaces**: none needed
- **Upstream patch**: lists.openwall.net/netdev/2026/05/06/114

## CVE-2026-46300: fragnesia, ESP-in-TCP / ULP path

Fragnesia, by William Bowling (V12), uses a different surface: `TCP_ULP espintcp`, a TCP option that installs an upper layer handler to encrypt and decrypt ESP directly in the TCP layer. What makes this path elegant is the timing of the ULP installation.

### Installing the ULP late

The sender splices the target file's data into the TCP socket, where it enters the receiver's receive queue as page cache. Only then does the receiver install `TCP_ULP espintcp` through setsockopt. The ULP processes the data already waiting, in place, and decrypts the already queued page cache in place.

*Sender/receiver synchronization*

```
// Thread receiver
conn = accept(srv)
sleep(30ms)   // attendre que le sender ait splicé le fichier dans le recv buffer
setsockopt(conn, IPPROTO_TCP, TCP_ULP, "espintcp")
// -> ULP traite les données déjà en queue, in-place -> XOR keystream dans le page cache

// Thread sender
sock = connect(receiver)
send(sock, esp_header_prefix)  // 18 octets : len(2) + header ESP(16)
sleep(1ms)
splice(file_fd, &offset, pipe_write, NULL, 4096, 0)
splice(pipe_read, NULL, sock,       NULL, 4096, 0)
// données du fichier maintenant dans le recv buffer du receiver
```

### AES-GCM as a controlled XOR

AES-128-GCM produces a keystream by encrypting a counter block: `salt(4) || IV(8) || counter_be32`. The counter block at position 2 is `salt || IV || 0x00000002`. By varying the IV you control the keystream, and therefore what gets XORed into the page cache. The exploit builds a lookup table through `AF_ALG`: for each possible keystream value (0x00 to 0xFF), which IV produces it? All 256 values are covered within the first 65536 nonces.

*AES-GCM keystream table*

```
// Construire la table une fois au démarrage
for nonce in range(65536):
    counter_block = salt + nonce_as_iv + b'\x00\x00\x00\x02'
    keystream_byte = AES_ECB_encrypt(key, counter_block)[0]
    if keystream_byte not in table:
        table[keystream_byte] = nonce

// Pour écrire un octet à l'offset i :
current  = read_byte(file, i)
needed   = current ^ desired   // keystream nécessaire
nonce    = table[needed]
// Lancer un trigger avec cet IV :
//   current XOR needed = current XOR (current XOR desired) = desired
```

**Characteristics**

- **Deterministic**: 1 SA, keystream table, 1 byte per trigger
- **Target**: /usr/bin/su (same shellcode as dirtyfrag)
- **Required module**: esp6 (IPv6 loopback)
- **Namespaces**: none needed
- **Upstream patch**: lists.openwall.net/netdev/2026/05/13/79

## CVE-2026-31635: dirtydecrypt, RxRPC / rxgk path

Dirtydecrypt, by Aaron Esau (V12), is the probabilistic member of the family. It uses rxgk (AFS Kerberos 5, as opposed to rxkad, which is Kerberos 4). The cipher is AES-128-CTS (krb5enc, RFC 3961). It is the slowest of the four to run, but the principle is fascinating.

### Why probabilistic

Unlike the previous variants, the exploit cannot pick exactly what gets written on each trigger. The rxgk session key is generated randomly on every attempt through `add_key("rxrpc", ...)`. The first byte of the AES-128-CTS block decrypted into the page cache is therefore uniformly random: a 1/256 chance that this byte is exactly the target value.

### The sliding window technique

A single trigger covers 16 consecutive bytes: page_cache[i..i+15]. The sliding window trick uses that to repair the "collateral damage":

- Fire at offset i until page_cache[i] == target[i] (~256 attempts on average)
- Move to i+1. The next trigger writes page_cache[i+1..i+16]
- It corrupts bytes i+1..i+16, but byte i is out of the window and will not be touched again
- Progress only goes forward, never back

*Sliding window: the logic*

```
for i in range(192):                      # pour chaque octet du shellcode
    while mmap[i] != shellcode[i]:         # tant que l'octet n'est pas bon
        generate_random_aes128_key()       # nouvelle clé rxgk aléatoire
        trigger_rxgk_decrypt(offset=i)     # byte i devient aléatoire -> 1/256 de succès
    // byte i est correct, avancer
    // prochain trigger à offset i+1 n'affecte pas byte i
```

> **In practice:** ~256 attempts per byte, ~49,152 triggers for 192 bytes. That is a few minutes of exploitation on a system with rxrpc loaded. The PoC caps each byte at 10,000 attempts (~1.9M triggers in the worst case) to avoid an infinite loop.

**Characteristics**

- **Probabilistic**: 1/256 per byte, sliding window
- **Expected cost**: ~256 triggers per byte, ~49,152 in total
- **Target**: /usr/bin/su
- **Required module**: rxrpc (autoloaded)
- **Namespaces**: none needed

## Comparison table: the page cache family

```text
CVE-2026-31431
path :: AF_ALG / authencesn
modèle :: Déterministe
granule :: 4 octets / trigger
triggers :: plen/4 (variable)
crypto :: authencesn(hmac-sha256, cbc-aes)
cible :: tout binaire SUID
module :: algif_aead

CVE-2026-43284
path :: XFRM / ESP-in-UDP
modèle :: Déterministe
granule :: 4 octets / SA
triggers :: 48 SAs
crypto :: CBC-AES + HMAC-SHA256
cible :: /usr/bin/su
module :: esp4 / esp6

CVE-2026-43500
path :: RxRPC / rxkad
modèle :: Déterministe (bruteforce offline)
granule :: 8 octets / trigger
triggers :: 3 clés fcrypt
crypto :: PCBC(fcrypt)
cible :: /etc/passwd
module :: rxrpc

CVE-2026-46300
path :: ESP-in-TCP / ULP
modèle :: Déterministe (table keystream)
granule :: 1 octet / trigger
triggers :: 1 SA, 192 triggers max
crypto :: AES-128-GCM
cible :: /usr/bin/su
module :: esp6 (IPv6)

CVE-2026-31635
path :: RxRPC / rxgk
modèle :: Probabiliste (1/256)
granule :: 1 octet / trigger
triggers :: ~49 152 en moyenne
crypto :: AES-128-CTS (krb5enc)
cible :: /usr/bin/su
module :: rxrpc
```

| CVE | Race | Namespaces | Disk modified | Reboot safe |
| --- | --- | --- | --- | --- |
| CVE-2026-31431 | No | None | No | Yes |
| CVE-2026-43284 | No | NEWUSER + NEWNET | No | Yes |
| CVE-2026-43500 | No | None | No | Yes |
| CVE-2026-46300 | No | None | No | Yes |
| CVE-2026-31635 | No | None | No | Yes |

![Wait, it's all page cache? Always has been](/images/articles/dirty-frag-pagecache/wait-its-all.webp)
*5 bugs, 5 different paths, 1 single primitive*

## pintheft: a different primitive, same result

Pintheft, also by Aaron Esau (V12), reaches the same result (writing into the page cache of a SUID binary) through a radically different path. No splice, no in-place crypto. It is a double decrement of a page's refcount, combined with io_uring keeping a pointer that dangles into the void.

> **A change of register:** the five previous bugs are verification errors: someone forgot to copy before modifying. Pintheft is a counting error: a reference count that should be decremented once is decremented twice. The end result is similar (corrupted page cache, root shell), but the path is harder to follow.

### The RDS zcopy bug: a refcount double free

The bug sits in `rds_message_zcopy_from_user()`. The function pins user pages one by one with `FOLL_GET`. If a page faults (a PROT_NONE guard page, for example), the error path calls `put_page()` on the pages already pinned, then `rds_message_purge()` calls `__free_page()` on them again, because `op_mmp_znotifier` was NULLed while `op_nents` and the sg entries stayed intact. Every failing sendmsg steals exactly 1 reference from the first page.

### The role of io_uring and CONFIG_INIT_ON_ALLOC

To get around `CONFIG_INIT_ON_ALLOC_DEFAULT_ON` (which zeroes pages on allocation and triggers checks), the target page is first registered with io_uring through `IORING_REGISTER_BUFFERS`. That adds `GUP_PIN_COUNTING_BIAS` (= 1024) to the refcount through `FOLL_PIN`. 1024 references are then stolen through failing RDS zcopy sends. The refcount drops back to ~1 (just the PTE mapping). `munmap` goes through the normal free path without triggering bad_page.

### The full chain

*pintheft: the chain end to end*

```
// 1. Pin à CPU 0, drainer le PCP
sched_setaffinity(0, cpu0)
// Drainer 512 pages du PCP (Per-CPU Page list) pour contrôler l'ordre LIFO

// 2. Enregistrer la page dans io_uring (refcount +1024 via FOLL_PIN)
IORING_REGISTER_BUFFERS(ring, &buf, page_size)
// refcount = 1025

// 3. Cloner le ring -> daemon daemon.Close() empêche unpin_user_folio
IORING_REGISTER_CLONE_BUFFERS(ring2, ring)  // imu->refs = 2
// daemon forké garde ring2 ouvert : unpin_user_folio sautera (refs > 1)

// 4. Voler 1024 refs via RDS zcopy échouants (PROT_NONE guard page)
for i in range(1024):
    rds_sendmsg(buf, buf + page_size)  // faulte sur la guard page -> -1 ref
// refcount = ~1

// 5. Évincer le page cache du binaire cible
fadvise(su_fd, 0, page_size, POSIX_FADV_DONTNEED)

// 6. Section critique : munmap + pread en raw syscalls consécutifs
// munmap -> page libérée, atterrit en tête du PCP LIFO
// pread(su_fd) -> page cache allocator prend la tête du PCP -> notre page
munmap(buf, page_size)       // raw syscall, pas d'interruption entre les deux
pread(su_fd, buf2, page_size, 0)

// 7. io_uring a toujours un bvec dangling vers notre page = page cache de su
// READ_FIXED -> lit le shellcode depuis le payload file et l'écrit via bvec dangling
IORING_OP_READ_FIXED(ring, payload_fd, buf, page_size)

// 8. Vérifier et spawn PTY root shell
verify(su_fd, shellELF) && exec_pty(su_path)
```

### The munmap / pread critical section

The critical section between `munmap` and `pread` must run with as few instructions as possible in between. If another allocation slips between the two syscalls, another page takes the head of the PCP before the pread, and that page becomes the page cache of `su`, not ours. The original PoC solves this with back-to-back raw syscalls and CPU affinity, to avoid being preempted between the two calls.

**Characteristics**

- **Primitive**: RDS double free + dangling io_uring bvec
- **Target**: any readable SUID binary
- **Required modules**: CONFIG_RDS=m, CONFIG_IO_URING=y
- **Exposure**: Arch Linux particularly exposed (RDS loaded by default)
- **Disk modified**: No (page cache only)
- **Retries**: 5 max (depends on PCP LIFO timing)

## Detection and mitigation

### Immediate mitigation: disable the modules

Most machines have no reason to load rxrpc, algif_aead or esp4/esp6. Disabling them cuts every exploitation path of this family.

*Blacklisting the vulnerable modules*

```
# Décharger si présents
rmmod rxrpc algif_aead esp4 esp6 2>/dev/null

# Blacklist permanente
cat > /etc/modprobe.d/no-lpe-2026.conf << 'EOF'
install rxrpc /bin/false
install algif_aead /bin/false
install esp4 /bin/false
install esp6 /bin/false
install rds /bin/false
EOF

# Vérification
lsmod | grep -E 'rxrpc|algif_aead|esp4|esp6|^rds '
# -> aucune sortie = modules non chargés
```

Ubuntu 26.04, Fedora 40+ and CentOS Stream 10 already block these modules from loading by default through AppArmor / SELinux. More conservative distributions (Arch Linux in particular) do not.

### Detection: observable signals

**Unusual network module loading**

*auditd: detecting suspicious module loads*

```
-a always,exit -F arch=b64 -S init_module,finit_module \
   -k kernel_module_load

# Chercher dans les logs :
ausearch -k kernel_module_load | grep -E 'rxrpc|algif|esp4|esp6|rds '
```

**Abnormal NETLINK_XFRM activity**

CVE-2026-43284 installs 48 XFRM SAs in a burst from a non-VPN process. Outside a legitimate IPsec context, that is a strong signal.

*Listing active SAs*

```
ip xfrm state
# Un burst de 48+ SAs avec des SPIs séquentiels (0xDEADBE10, 0xDEADBE11...)
# depuis un processus sans CAP_NET_ADMIN hors namespace est anormal
```

**eBPF: tracing suspicious splice() + send()**

A splice(file, pipe) followed by splice(pipe, socket) from a non-root process is characteristic of the exploitation primitive.

*bpftrace: detecting the splice/send chain*

```
tracepoint:syscalls:sys_enter_splice
/uid != 0/
{
    printf("splice() par %s (pid %d): fd_in=%d fd_out=%d\n",
           comm, pid, args->fd_in, args->fd_out);
}
```

### Mitigation: unprivileged user namespaces

CVE-2026-43284 needs unprivileged user namespaces. Disabling them blocks that specific vector (the others do not need them).

*Disabling unprivileged user namespaces*

```
sysctl -w kernel.unprivileged_userns_clone=0
echo "kernel.unprivileged_userns_clone=0" >> /etc/sysctl.d/99-security.conf
```

This breaks rootless Podman and some browser sandboxes. Weigh it against your context before applying it in production.

## What it teaches

The fix is identical in all four dirty frag cases: add `skb_cow_data()` before every in-place crypto operation. For copyfail, the fix reverts the 2017 in-place optimization. For pintheft, the patch fixes the double put_page in the error path of rds_message_zcopy_from_user().

What strikes me about this wave is the absence of traditional memory corruption. No overflow, no UAF, no type confusion. Each exploit takes correct semantics and uses them in a way nobody planned for:

- **splice() is built for zero copy**: that is its normal behaviour
- **in-place decryption is a legitimate optimization**: that is its normal behaviour
- combining the two gives an arbitrary write into the page cache

The missing invariant ("before modifying a buffer, check that it is ours") is easy to forget when working on an isolated subsystem. XFRM, RxRPC and TCP ULP were written by different teams, at different times, and each one forgot the same check. That is a strong argument for putting this kind of guard inside the primitive itself rather than counting on every caller.

As for me: rewriting these five exploits forced me to read parts of the kernel I would never have touched otherwise: algif_aead, xfrm_input, rxkad_verify_packet_1, the io_uring SQ/CQ code... Reading alone is not enough. It is by reimplementing every data structure and every syscall that the details that make the difference become obvious.

![Surprised Pikachu: execve(/usr/bin/su) after the exploit](/images/articles/dirty-frag-pagecache/meme-pikachu.en.webp)

## Credits and references

### Original discoveries

- **Taeyang Lee / Theori · Xint Code**: CVE-2026-31431 (copyfail), [copy.fail](https://copy.fail)
- **V4bel**: CVE-2026-43284 + CVE-2026-43500 (dirtyfrag), [github.com/V4bel/dirtyfrag](https://github.com/V4bel/dirtyfrag)
- **Aaron Esau / V12**: CVE-2026-31635 (dirtydecrypt) + pintheft, [github.com/v12-security/pocs](https://github.com/v12-security/pocs)
- **William Bowling / V12**: CVE-2026-46300 (fragnesia), [github.com/v12-security/pocs](https://github.com/v12-security/pocs)

### Upstream patches

- **CVE-2026-31431**: github.com/torvalds/linux/commit/a664bf3d603d
- **CVE-2026-43284**: lists.openwall.net/netdev/2026/05/06/112
- **CVE-2026-43500**: lists.openwall.net/netdev/2026/05/06/114
- **CVE-2026-46300**: lists.openwall.net/netdev/2026/05/13/79
