Lorna Research is just me, 0xbbuddha. When I find a bug with someone else, their name is on the CVE.

## The name

Lorna comes from Lorna Shore, my favourite metal band, and from a character in Batman.

Before this site, I published my research under another handle, [Koshmare-Blossom](https://github.com/Koshmare-Blossom). I'd made that account because I wanted to do deep research the way Nightmare-Eclipse does. After a while, having two names made everything harder. Lorna now brings that research together under my main handle, and Koshmare-Blossom became the GitHub organisation that keeps the code from that period.

## What I do

I read patches and CVEs down to the source, to understand why the bug exists and what it really takes to exploit it. That's what [Dirty Frag](/publications/dirty-frag-pagecache/) and [the cross-cache post](/publications/cross-cache-vs-random-kmalloc-caches/) are about.

I also rewrite public exploits, in another language or at a lower level, to understand them from the inside: Dirty Frag, Fragnesia, DirtyDecrypt and CIFSwitch in Go, PinTheft in x86_64 assembly. They live in the [Koshmare-Blossom](https://github.com/Koshmare-Blossom) organisation.

I also hunt for my own bugs. Three are in sudo, one is in Netdata, and each has its page on this site.

And I take apart whatever I get my hands on, like the Bluetooth protocol of [my Marshall speakers](/publications/marshall-ble-re/), or I write the tools I'm missing, like [ScoffLdr](/publications/scoffldr-modern-coff-bof-loader/).

## How I work

Every PoC published here has run twice: on the vulnerable version, where it has to work, and on the patched version, where it must do nothing. If the fix doesn't stop the PoC, either I didn't understand the bug or the fix is incomplete. Either way, it's worth knowing before publishing.

The machine and the tools are on the [Setup](/setup/) page.

## Disclosure

When I find a vulnerability, I tell the maintainers first. They choose when I talk about it: when the fix ships, or at the end of a deadline we agree on together. Each CVE page has the full timeline.
