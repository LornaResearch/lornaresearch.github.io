Quand j'ai besoin de faire tourner un BOF en dehors de Cobalt Strike, je me tourne encore vers CoffeeLdr. [COFFLoader](https://github.com/trustedsec/COFFLoader) de TrustedSec et [CoffeeLdr](https://github.com/Cracked5pider/CoffeeLdr) de C5pider ont réglé le vrai problème il y a des années : prendre un `.o`, le reloger, câbler les `Beacon*` et les imports, appeler `go()`. Cette base est solide, et je n'avais aucune raison de réécrire les calculs de relocation.

Ce que je voulais, c'était moderniser tout ce qu'il y a *autour*. Les loaders classiques datent d'une époque où le commit privé, le RWX (ou presque), et parfois un `LoadLibrary` suivi d'un écrasement de `.text` sur un module qui reste dans le PEB, étaient des compromis acceptables. Depuis, les scanners mémoire ont évolué : que le BOF affiche « hello » ne suffit plus, il faut aussi regarder ce qu'il laisse en mémoire.

J'ai donc écrit **ScoffLdr**. Il fait le même travail que CoffeeLdr, avec la même ABI pour les fichiers objets existants, mais avec une gestion de la mémoire adaptée à la façon dont on inspecte les processus en 2026. Le nom, c'est juste un jeu de mots sur COFF, sans reprendre le café.

## Petit rappel : ce qu'est un loader de BOF

Un BOF n'est pas un PE. C'est un objet COFF Windows : des sections, des symboles, des relocations, et un point d'entrée qui s'appelle en général `go`. Le loader doit placer ces sections quelque part, résoudre les symboles externes comme `BeaconPrintf` ou `KERNEL32$VirtualAlloc`, appliquer les relocations, appeler le point d'entrée, et idéalement nettoyer derrière. CoffeeLdr fait tout ça, ScoffLdr aussi. La différence se joue en dessous : où l'image réside en mémoire, et comment elle disparaît.

## Ce que j'ai vraiment changé

Ce n'est pas un loader furtif. Il résiste simplement mieux aux vérifications classiques que tout le monde connaît déjà.

**Pas de RWX.** L'image est construite en écriture, puis durcie. Le code finit en `PAGE_EXECUTE_READ`. Les données restent en RW ou RO. Si une section devait être à la fois inscriptible et exécutable, l'écriture est retirée volontairement. Je préfère casser un BOF bizarre que livrer encore un blob RWX.

***Adossé à une image, par défaut.** `--private` existe toujours pour les labs et en solution de repli, mais le chemin par défaut ouvre une DLL de System32, la mappe avec `CreateFileMapping(..., SEC_IMAGE)`, écrase uniquement ce dont on a besoin dans `.text`, reloge *sur place* pour que les adresses de base soient cohérentes, passe en RX, exécute `go()`, efface, puis appelle **`UnmapViewOfFile`**. Le mapping disparaît. On ne garde pas dans le LDR un souvenir chargé par `LoadLibrary`, avec des pages `SharedOriginal=0` qui traînent une fois le BOF terminé.

Ce dernier point passe facilement inaperçu. Recopier les octets d'origine de `.text` dans un module toujours chargé ne restaure **pas** `SharedOriginal`. Démapper la vue, en revanche, retire ces pages modifiées du processus. Pendant l'exécution, les pages écrasées restent en COW, non originales. Pour un BOF éphémère, ça me va : on entre, on exécute, on repart.

**Une vraie GOT au lieu d'une soupe de FunMap.** Les symboles externes atterrissent dans une table de pointeurs. En mode privé, cette table est verrouillée en lecture seule une fois remplie. L'ancien schéma « une seule arène RWX qui contient tout » est exactement ce sur quoi les outils d'analyse mémoire aiment trébucher.

**Des opérations mémoire interchangeables.** Les builds de lab utilisent `VirtualAlloc` / `VirtualProtect`. `--nt` bascule l'allocation, la protection et la libération vers les appels `Nt*` de ntdll. La résolution de symboles peut rester en Win32 classique. Ce qui sera utile plus tard pour un implant, c'est la table d'opérations (`SCOFF_OPS`) : on peut y injecter des syscalls sans retoucher au moteur de relocation.

## Le pipeline

```text
COFF bytes
  -> parse / size
  -> allocate residency (SEC_IMAGE .text  or  private RW)
  -> map sections + GOT
  -> resolve symbols, apply relocs
  -> harden protections (never RWX)
  -> call entry (go)
  -> wipe
  -> unmap or VirtualFree
```

Le stomp ouvre `System32\<cover.dll>` (par défaut, j'utilise `xpsservices.dll`), le mappe en `SEC_IMAGE`, et se sert de cette section exécutable comme base de l'image. Si la DLL de couverture est absente ou si sa `.text` est trop petite, on retombe sur le mode privé. C'est voulu : une machine de lab sans la DLL doit quand même faire tourner le BOF hello, pas planter pour un détail.

## Est-ce que ça tourne vraiment ?

Oui. Le même petit objet hello, trois postures, la même ligne `BeaconPrintf` :

![ScoffLdr exécutant hello.o avec --stomp, --stomp --nt, et --private --nt](/images/articles/scoffldr-modern-coff-bof-loader/scoffldr.webp)
*SEC_IMAGE, SEC_IMAGE + Nt\*, privé + Nt\*. Si les relocations ou le câblage de la GOT sont faux, on n'obtient pas une jolie chaîne. On obtient un crash ou un symbole non résolu.*

```text
ScoffLdr.exe --stomp hello.o
ScoffLdr.exe --stomp --nt hello.o
ScoffLdr.exe --private --nt hello.o
```

C'était la première étape. Ensuite, il fallait regarder la mémoire.

## Observer la résidence en direct

Que hello s'affiche ne me suffisait pas : je voulais *voir* la carte mémoire pendant que l'image était encore mappée, avant que le démontage n'efface les traces. J'ai donc ajouté deux options simples au harnais : `-v` affiche les adresses de base, et `--pause <ms>` dort après le durcissement et avant `go()`. Ça laisse le temps d'ouvrir System Informer (ou Process Hacker).

```text
ScoffLdr.exe --stomp -v --pause 100000 hello.o
ScoffLdr.exe --private -v --pause 100000 hello.o
```

En mode stomp, il faut chercher l'adresse de la vue de section ou de la base d'image affichée. On doit tomber sur une région **Image** adossée à `xpsservices.dll`, avec la zone écrasée en **RX** :

![System Informer pendant la pause en stomp SEC_IMAGE : région Image pour xpsservices.dll](/images/articles/scoffldr-modern-coff-bof-loader/scoffldr-stomp-pause.webp)
**Pause pendant `--stomp` : même adresse que celle affichée par le loader, type Image, chemin xpsservices.dll, zone exécutable en RX.*

Même BOF, en `--private`, à la base d'image affichée. Cette fois, c'est une allocation **Private** de 16 Ko : la page de la GOT en **R**, la page de code en **RX**, et toujours pas de RWX :

![System Informer pendant la pause en mode privé : Private 16 Ko, R puis RX](/images/articles/scoffldr-modern-coff-bof-loader/scoffldr-private-pause.webp)
**Pause pendant `--private` : commit privé, aucune DLL derrière, aucun blob RWX. Même fichier objet, empreinte mémoire différente.*

Les deux captures résument l'idée : un seul `.o`, deux formes en mémoire, et aucune ne ressemble à la zone privée RWX de 2021 que tous les outils cherchent déjà.

## Comparé à CoffeeLdr

CoffeeLdr reste la référence, et les crédits en fin d'article sont sincères. ScoffLdr s'inscrit dans sa lignée : le même workflow de BOF, avec la partie résidence mise à jour pour 2026.

Les deux loaders exécutent un BOF, ça ne change pas. Les designs de l'époque de CoffeeLdr utilisaient souvent un commit privé ou un stomp via `LoadLibrary`, ce qui avait du sens au moment où ils sont sortis. ScoffLdr garde le même objectif et met à jour le chemin par défaut : mapper en `SEC_IMAGE`, n'écraser que le nécessaire dans `.text`, puis démapper une fois terminé, pour que le mapping n'ait pas à s'attarder dans le LDR.

Les protections suivent la même modernisation. Les anciens loaders laissaient souvent du RWX, ou presque. ScoffLdr construit en écriture, durcit ensuite en RX / RW / RO, et évite volontairement de laisser du RWX. Après `go()`, on efface les octets, puis on lâche le mapping (ou on libère la région privée), pour ne rien laisser derrière.

L'API mémoire est une évolution plus modeste. Les fonctions Virtual* suffisent en lab. La table d'opérations existe pour qu'un implant puisse déplacer l'allocation, la protection et la libération vers `Nt*` ou des syscalls sans réécrire une nouvelle fois le code de relocation. Les fonctions Beacon d'injection et de spawn restent des stubs ici, comme dans tout loader de lab : c'est à l'hôte de gérer cette partie.

Rien de tout ça ne vient de calculs de relocation astucieux : quiconque a lu le code de TrustedSec connaît déjà `REL32` et les emplacements de type IAT. Ce qui change, c'est l'endroit où se trouvent les octets, et la façon dont ils disparaissent une fois le BOF terminé.

## Ce que ça ne règle pas

Pendant que le BOF tourne, les pages écrasées restent des pages d'image modifiées : un scanner qui passe en pleine exécution a toujours quelque chose à voir. Le spoofing de pile n'est pas le rôle du loader, donc les appels qui partent du BOF ont l'air de venir de la zone mémoire choisie. Les syscalls à l'intérieur du BOF, c'est à l'auteur du BOF de s'en occuper (ou à une API Beacon plus riche qui expose les stubs de l'implant). ScoffLdr permet seulement d'*héberger* facilement ces stubs plus tard. Et il ne fonctionne qu'en x64.

## Pour conclure

Exécuter le BOF reste la première étape. La suivante, c'est de laisser derrière soi un processus propre selon les critères de 2026 : pas de RWX, pas de module modifié qui traîne dans le LDR quand on peut l'éviter, et un démontage qui lâche vraiment le mapping.

CoffeeLdr et COFFLoader restent la base. ScoffLdr, c'est la gestion mémoire que je voulais avoir avant de reprendre la même idée dans un agent PIC.

### Crédits

Rien de tout ça n'existerait sans [CoffeeLdr](https://github.com/Cracked5pider/CoffeeLdr) de C5pider et [COFFLoader](https://github.com/trustedsec/COFFLoader) de TrustedSec.
