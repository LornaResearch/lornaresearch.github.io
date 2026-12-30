Ce bug se trouve dans le binaire sudo lui-même, celui qui est setuid root et qui tourne chaque fois que vous tapez `sudo`.

De la mémoire est libérée une fois, puis relue et libérée une seconde fois : un use-after-free suivi d'un double free, dans un processus root, et c'est la commande que sudo vient de lancer qui décide du moment. Je n'en ai jamais tiré plus qu'un crash, et j'explique pourquoi. Le plus intéressant, c'est comment il est arrivé là : un petit correctif raisonnable de 2023, qui a créé un bug dans un chemin de code que personne ne regardait.

C'est **CVE-2026-155025**. Pas de shell root à la fin, donc ne vous emballez pas.

## Ce que fait le mode intercept

Par défaut, sudo vérifie la commande demandée, la lance, et c'est tout. Si cette commande lance d'autres programmes (un shell qui exécute un script, `make` qui appelle le compilateur…), sudo ne les voit jamais.

Depuis la 1.9.8, deux options changent ça. `log_subcmds` journalise chaque programme lancé par la commande, et le tag `INTERCEPT` va plus loin : chacun de ces programmes doit aussi être autorisé par sudoers. sudo a deux façons de faire :

- dso :: sudo précharge une petite bibliothèque, `sudo_intercept.so`, dans la commande. Elle intercepte `execve()` et demande la permission au front-end via un socket dont le numéro est dans `SUDO_INTERCEPT_FD`.
- trace :: sudo surveille la commande avec `ptrace` et seccomp, et l'arrête à chaque `execve()`. Linux uniquement.

> Sous Linux, `trace` est le mode par défaut quand il est disponible, donc il faut régler `intercept_type=dso` soi-même pour utiliser la bibliothèque. Sous FreeBSD et les autres systèmes, il n'y a pas de backend ptrace : **dso est la seule option**, et c'est ce qu'on obtient dès qu'on active `log_subcmds` ou `INTERCEPT`.

## Une closure, deux propriétaires

Je l'ai trouvé en passant en revue la durée de vie des pointeurs dans le front-end root, à la recherche d'objets rangés à deux endroits à la fois : le genre où un côté libère l'objet et l'autre n'en est jamais informé. La closure d'intercept en faisait partie.

Les deux backends gardent l'état d'une conversation dans une `struct intercept_closure` : le socket, un buffer de lecture, la commande en cours de vérification, ses arguments et son environnement. La première est créée par `intercept_setup()`, et le code d'exécution la range dans `ec->intercept` :

*src/exec_pty.c (pareil dans exec_nopty.c)*

```c
ec->intercept = intercept_setup(intercept_sv[0], ec->evbase, details);
```

En mode dso, la boucle d'événements pilote aussi cette closure. Une fois que la bibliothèque a dit bonjour, un pointeur vers elle est rangé dans une globale, `accept_closure`. Et si quoi que ce soit tourne mal sur le socket, `intercept_cb()` ferme la connexion et libère la closure :

*src/exec_intercept.c - intercept_cb()*

```c
if (!success)
    intercept_connection_close(closure);   /* closes the fd, resets, free(closure) */
```

`ec->intercept` n'est pas mis à jour. Todd l'a expliqué dans sa réponse : avant le code ptrace, la closure était privée au code d'intercept, et `accept_closure` était le seul endroit où elle était rangée. Le travail sur ptrace a ajouté un second pointeur vers le même objet, et le code qui le libère ne connaît que le premier.

## Le bug : libérée, puis nettoyée encore

Quand la commande se termine, sudo démonte tout avec `intercept_cleanup()`. La voici avant le correctif :

*src/exec_intercept.c - intercept_cleanup(), avant le correctif*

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

Lisez les deux commentaires, puis regardez les conditions. Le code ne vérifie pas quel backend est utilisé. Il devine : si `accept_closure` est renseignée, ce doit être dso ; sinon, si `ec->intercept` l'est, ce doit être ptrace.

Imaginez maintenant le mode dso, où le tout premier échange échoue, avant la fin du bonjour. La closure a été libérée par `intercept_connection_close()`. `accept_closure` n'a jamais été renseignée, puisqu'on n'est jamais allé aussi loin. Mais `ec->intercept` pointe toujours vers la mémoire libérée. La devinette tombe donc à côté, et sudo exécute la branche ptrace :

1. `intercept_closure_reset()` lit les champs d'une closure déjà libérée (`buf`, `command`, `run_argv`, `run_envp`, `listen_sock`), libère ce vers quoi ils pointent et ferme le socket : **use-after-free**.
1. `free(ec->intercept)` libère la closure une seconde fois : **double free**.

Cette branche a été ajoutée en mars 2023 par `c61306e58`, « Plug a memory leak with ptrace-based intercept », sorti dans la 1.9.14. La closure ptrace n'était jamais libérée, donc le commit la libère à la fin, ce qui est un correctif légitime. Il n'a simplement pas prévu que `ec->intercept` pouvait aussi contenir une closure dso, peut-être déjà disparue.

## Le déclencher

Il suffit que le premier échange échoue. J'ai trouvé deux façons simples.

**Un binaire statique.** Un programme lié statiquement ne charge jamais `sudo_intercept.so`, donc il ne dit jamais bonjour. Quand il se termine, le front-end lit EOF sur le socket, le premier échange échoue, et la closure est libérée. N'importe quel binaire statique autorisé par une règle fait l'affaire, même inoffensif :

*sudoers*

```
Defaults log_subcmds, intercept_type=dso     # just log_subcmds on FreeBSD
testuser ALL=(root) NOPASSWD: /usr/local/bin/staticprog
```

*Sortie*

```
$ sudo /usr/local/bin/staticprog
static ran
free(): double free detected in tcache 2
Aborted (core dumped)
```

**Une commande qui parle trop tôt.** La commande peut aussi écrire n'importe quoi sur `SUDO_INTERCEPT_FD`. Quatre octets `0xff` suffisent : le front-end les lit comme une longueur de message de 4 Go, la refuse, et libère la closure tout de suite. Le plus intéressant, c'est que la commande continue de tourner, et qu'elle n'a pas besoin d'être root :

*sudoers*

```
Defaults log_subcmds, intercept_type=dso
testuser ALL=(bob) NOPASSWD: /usr/local/bin/earlyfree
```

*Sortie*

```
$ sudo -u bob /usr/local/bin/earlyfree
sudo: client request too large: 4294967295
child exiting
free(): double free detected in tcache 2
Aborted (core dumped)
```

Un processus qui tourne en `bob` décide donc du moment d'un `free()` dans le front-end root, et le pointeur pendant reste là jusqu'à la fin de la commande. La première fois que j'ai vu ça, j'ai cru tenir quelque chose de bien plus gros.

Sous Linux, la glibc repère le second `free()` et tue le processus. On perd au passage le vrai code de sortie (sudo renvoie 134), et avec `log_exit_status` la ligne `EXIT=` n'arrive jamais dans les logs. Sous FreeBSD, jemalloc ne dit rien : tout a l'air normal et sort avec 0. Activez le junk filling de jemalloc, et le nettoyage lit des pointeurs poubelle dans la closure libérée et fait un segfault : il lit donc bien de la mémoire libérée.

## Peut-on faire plus qu'un crash ?

C'est sur cette question que j'ai passé le plus de temps. Pour qu'un use-after-free devienne quelque chose de plus méchant, la mémoire libérée doit être redistribuée, entre le premier free et le nettoyage, à une allocation dont on contrôle le contenu. Le nettoyage libérerait alors des pointeurs de notre choix.

La closure fait 192 octets. J'ai suivi chaque allocation du front-end entre les deux free, sous gdb sous Linux et avec DTrace sous FreeBSD, dans toutes les configurations auxquelles j'ai pensé : `log_subcmds` seul, I/O logging, `use_pty`, logs compressés, `!log_passwords`. Le résultat a toujours été le même : le bloc libéré n'est jamais réutilisé. Pour un serveur de logs distant, j'ai plutôt vérifié le code du client : il arrondit ses buffers à des puissances de deux (128, 256…), donc ils ne tombent jamais dans la classe de taille de la closure. Le front-end passe surtout son temps à attendre la commande, et rien de ce qu'il alloue entre-temps n'a la bonne taille avec un contenu contrôlé par la commande.

Et comme personne ne réutilise la mémoire, les champs que lit le nettoyage sont ceux que le premier reset a déjà remis à zéro (`NULL`, `-1`). Le second reset ne fait rien, et le second `free()` est attrapé par la glibc. Sous Linux, on obtient un crash propre, pas une corruption contrôlée.

> Bilan : un vrai bug de sûreté mémoire dans un processus setuid root, accessible avec une configuration par défaut sous FreeBSD dès qu'on journalise les sous-commandes. Ce que j'ai pu montrer, c'est un crash et un enregistrement de fin perdu. Je n'ai pas trouvé de chemin vers l'exécution de code, ce qui ne veut pas dire qu'il n'en existe pas.

## Le correctif

Dans mon rapport, je proposais de vérifier le backend dans le nettoyage. Todd a choisi ce qu'il appelle l'approche ceinture et bretelles, et a corrigé trois endroits d'un coup :

*508b5673d - intercept_cleanup(), après le correctif*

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

- le nettoyage arrête de deviner et vérifie quel backend tourne vraiment ;
- ec->intercept est toujours remis à zéro, quoi qu'il arrive ;
- intercept_connection_close() remet accept_closure à zéro quand elle libère cette closure.

*508b5673d - intercept_connection_close()*

```
    intercept_closure_reset(closure);
+   if (closure == accept_closure)
+       accept_closure = NULL;
    free(closure);
```

Un détail : sa première version comparait les pointeurs juste après le `free()`. Ça marche en pratique, mais en C la valeur d'un pointeur libéré est techniquement indéterminée, donc j'ai proposé de remonter la vérification. Sa réponse : « You never know what a modern C compiler might do ». Bien vu. J'ai retesté son patch, puis le commit final, dans mon lab : les deux déclencheurs sortent proprement, en root comme en `bob`, et `INTERCEPT` est toujours appliqué, en dso comme en trace.

## Chronologie

- mars 2023 :: c61306e58 ajoute la branche de nettoyage ptrace (sudo 1.9.14)
- 14 déc. 2026 :: bug trouvé, reproduit sous Linux et dans une VM FreeBSD
- 14 déc. 2026 :: signalé en privé au mainteneur, par email
- 16 déc. 2026 :: patch du mainteneur retesté de mon côté, une remarque renvoyée
- 16 déc. 2026 :: correctif poussé en amont (508b5673d)
- 17 déc. 2026 :: CVE-2026-155025 attribuée par VulnCheck

Versions touchées : 1.9.14 à 1.9.17p2. L'advisory VulnCheck indique 1.9.9, mais la branche fautive n'est apparue qu'en 1.9.14 : avant, le nettoyage ne connaissait que `accept_closure`. Le correctif sera dans la prochaine version.

Je ne m'attendais pas à ça : Todd m'a dit qu'un autre chercheur avait signalé quelque chose de similaire un peu plus tôt, et qu'il n'avait pas encore eu le temps de regarder. Le commit nous crédite tous les deux, Ronny « rnocx » Nordstrand et moi, tout comme la CVE, que Ronny a demandée. Nous l'avons trouvé chacun de notre côté, donc je soupçonne que ce code va recevoir plus d'attention.

## Remerciements et références

Merci à **Todd C. Miller** pour la rapidité du correctif et pour m'avoir laissé écrire cet article, et à Ronny Nordstrand, qui l'a trouvé en premier.

- Advisory :: [VulnCheck - CVE-2026-155025](https://www.vulncheck.com/advisories/sudo-1.9.9-through-1.9-17p2-double-free-via-dso-based-intercept-cleanup)
- Correctif :: [sudo-project/sudo@508b567](https://github.com/sudo-project/sudo/commit/508b5673d73d3caece10ccc3ab46297e34337763)
- Origine :: [sudo-project/sudo@c61306e](https://github.com/sudo-project/sudo/commit/c61306e58)
