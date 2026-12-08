Quand j'ai besoin de faire tourner un BOF en dehors de Cobalt Strike, je me tourne encore vers CoffeeLdr. [COFFLoader](https://github.com/trustedsec/COFFLoader) de TrustedSec et [CoffeeLdr](https://github.com/Cracked5pider/CoffeeLdr) de C5pider ont réglé le vrai problème il y a des années : prendre un `.o`, le reloger, câbler les `Beacon*` et les imports, appeler `go()`. Cette base est solide. Je ne vais pas réécrire les calculs de relocation pour le plaisir.

Ce que je voulais ensuite, c'était moderniser tout ce qu'il y a *autour* de cette réussite. Les loaders classiques ont été conçus à une époque où le commit privé, le RWX (ou presque), et parfois un `LoadLibrary` suivi d'un écrasement de `.text` qui reste sur un module présent dans le PEB étaient des compromis acceptables. Les scanners mémoire ont évolué depuis. « Le BOF a affiché hello », c'est toujours nécessaire. Ce n'est plus toute l'histoire.

J'ai donc écrit **ScoffLdr**. Le même travail que CoffeeLdr. La même ABI pour les fichiers objets existants. Un modèle de résidence mémoire mis à jour pour la façon dont on inspecte les processus en 2026. Le nom, c'est juste la blague sur COFF, sans réutiliser le café.

## Petit rappel : ce qu'est un loader de BOF

Un BOF n'est pas un PE. C'est un objet COFF Windows : des sections, des symboles, des relocations, et un point d'entrée qui s'appelle en général `go`. Le loader doit placer ces sections quelque part, résoudre les symboles externes comme `BeaconPrintf` ou `KERNEL32$VirtualAlloc`, appliquer les relocations, appeler le point d'entrée, et idéalement nettoyer derrière. CoffeeLdr fait tout ça. ScoffLdr aussi. La bifurcation intéressante se situe uniquement en dessous : la résidence et le démontage.

## Ce que j'ai vraiment changé

Je ne prétends pas avoir écrit un loader furtif. Je prétends à une posture qui résiste mieux aux vérifications banales que tout le monde publie déjà.

**Pas de RWX.** L'image est construite en écriture, puis durcie. Le code finit en `PAGE_EXECUTE_READ`. Les données restent en RW ou RO. Si une section devait être à la fois inscriptible et exécutable, l'écriture est retirée volontairement. Je préfère casser un BOF bizarre que livrer encore un blob RWX.

**Adossé à une image par défaut.** `--private` existe toujours pour les labs et en solution de repli, mais le chemin par défaut ouvre une DLL de System32, la mappe avec `CreateFileMapping(..., SEC_IMAGE)`, écrase uniquement ce dont on a besoin dans `.text`, reloge *sur place* pour que les adresses de base soient honnêtes, passe en RX, exécute `go()`, efface, puis appelle **`UnmapViewOfFile`**. Le mapping disparaît. On ne garde pas dans le LDR un souvenir chargé par `LoadLibrary`, avec des pages `SharedOriginal=0` qui traînent une fois le BOF terminé.

Cette dernière phrase passe facilement inaperçue. Recopier les octets d'origine de `.text` dans un module toujours chargé ne restaure **pas** `SharedOriginal`. Démapper la vue, en revanche, retire ces pages modifiées du processus. Pendant l'exécution, les pages écrasées restent en COW, non originales. Pour un BOF éphémère, ça me va : on entre, on exécute, on repart.

**Une vraie GOT au lieu d'une soupe de FunMap.** Les symboles externes atterrissent dans une table de pointeurs. En mode privé, cette table est verrouillée en lecture seule une fois remplie. L'ancien schéma « une seule arène RWX qui contient tout » est exactement ce sur quoi les outils d'analyse mémoire aiment trébucher.

**Des opérations mémoire interchangeables.** Les builds de lab utilisent `VirtualAlloc` / `VirtualProtect`. `--nt` bascule l'allocation, la protection et la libération vers les appels `Nt*` de ntdll. La résolution de symboles peut rester en Win32 classique. Ce qui sera utile plus tard pour un implant, c'est la table d'opérations (`SCOFF_OPS`) : on peut y injecter des syscalls sans retoucher au moteur de relocation.

## Le pipeline, sans le marketing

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

Le stomp ouvre `System32\<cover.dll>` (par défaut, j'utilise `xpsservices.dll`), le mappe en `SEC_IMAGE`, et se sert de cette section exécutable comme base de l'image. Si la DLL de couverture est absente ou si sa `.text` est trop petite, on retombe sur le mode privé. C'est voulu. Une machine de lab sans la DLL doit quand même faire tourner le BOF hello, pas mourir sur une formalité.

## Est-ce que ça tourne vraiment ?

Oui. Le même petit objet hello, trois postures, la même ligne `BeaconPrintf` :

![ScoffLdr exécutant hello.o avec --stomp, --stomp --nt, et --private --nt](/images/articles/scoffldr-modern-coff-bof-loader/scoffldr.webp)
*SEC_IMAGE, SEC_IMAGE + Nt\*, privé + Nt\*. Si les relocations ou le câblage de la GOT sont faux, on n'obtient pas une jolie chaîne. On obtient un crash ou un symbole non résolu.*

```text
ScoffLdr.exe --stomp hello.o
ScoffLdr.exe --stomp --nt hello.o
ScoffLdr.exe --private --nt hello.o
```

C'était la première barre à franchir. Afficher la ligne de trois façons, puis regarder la mémoire.

## Observer la résidence en direct

Afficher hello est nécessaire. Ce n'est pas suffisant. Je voulais *voir* la carte mémoire pendant que l'image était encore mappée, avant que le démontage n'efface les traces. Le harnais a donc gagné deux options banales : `-v` affiche les adresses de base, et `--pause <ms>` dort après le durcissement et avant `go()`. System Informer (ou Process Hacker) dispose ainsi d'une fenêtre raisonnable.

```text
ScoffLdr.exe --stomp -v --pause 100000 hello.o
ScoffLdr.exe --private -v --pause 100000 hello.o
```

En mode stomp, cherchez l'adresse de la vue de section ou de la base d'image affichée. Vous devez tomber sur une région **Image** adossée à `xpsservices.dll`, avec la zone écrasée en **RX** :

![System Informer pendant la pause en stomp SEC_IMAGE : région Image pour xpsservices.dll](/images/articles/scoffldr-modern-coff-bof-loader/scoffldr-stomp-pause.webp)
*Pause pendant `--stomp`. La même adresse que celle affichée par le loader. Type Image, chemin xpsservices.dll, zone exécutable en RX.*

Même BOF, en `--private`. Cherchez la base d'image affichée. Cette fois, c'est une allocation **Private** de 16 Ko : la page de la GOT en **R**, la page de code en **RX**, et toujours pas de RWX :

![System Informer pendant la pause en mode privé : Private 16 Ko, R puis RX](/images/articles/scoffldr-modern-coff-bof-loader/scoffldr-private-pause.webp)
*Pause pendant `--private`. Commit privé, aucune DLL derrière, aucun blob RWX. Le même fichier objet, une autre silhouette.*

Cette paire résume tout l'argument. Un seul `.o`, deux formes, et aucune des deux ne ressemble à la coquille RWX privée de 2021 que tout le monde chasse déjà.

## Comparé à CoffeeLdr

CoffeeLdr reste la référence, et la section des crédits n'est pas une formalité. ScoffLdr s'inscrit dans cette lignée : le même workflow de BOF, avec la partie résidence mise à jour pour 2026.

Les deux loaders exécutent un BOF. Cette partie est commune. Les designs de l'époque de CoffeeLdr utilisaient souvent un commit privé ou un stomp via `LoadLibrary`, ce qui avait du sens au moment où ils sont sortis. ScoffLdr garde le même objectif et met à jour le chemin par défaut : mapper en `SEC_IMAGE`, n'écraser que le nécessaire dans `.text`, puis démapper une fois terminé, pour que le mapping n'ait pas à s'attarder dans le LDR.

Les protections suivent la même modernisation. Les anciens loaders laissaient souvent du RWX, ou presque. ScoffLdr construit en écriture, durcit ensuite en RX / RW / RO, et évite volontairement de laisser du RWX. Après `go()`, on efface les octets, puis on lâche le mapping (ou on libère la région privée). La silhouette intéressante n'a pas besoin de rester.

L'API mémoire est une évolution plus modeste. Les fonctions Virtual* suffisent en lab. La table d'opérations existe pour qu'un implant puisse déplacer l'allocation, la protection et la libération vers `Nt*` ou des syscalls sans réécrire une nouvelle fois le code de relocation. Les fonctions Beacon d'injection et de spawn restent des stubs ici, comme dans tout loader de lab honnête. C'est à l'hôte de gérer cette surface.

Rien de tout ça ne relève de calculs de relocation astucieux. Quiconque a lu TrustedSec connaît déjà `REL32` et les emplacements de type IAT. Le changement délibéré porte sur l'endroit où se trouvent les octets, et sur la propreté avec laquelle ils peuvent disparaître une fois le BOF terminé.

## Ce que ça ne règle pas

Soyons honnêtes sur la fenêtre. Pendant que le BOF tourne, les pages écrasées restent des pages d'image modifiées. Un scanner qui vous attrape en pleine exécution a toujours quelque chose à regarder. Le spoofing de pile sort du périmètre du loader : les appels qui partent du BOF ont l'air de venir de la résidence que vous avez choisie. Les syscalls à l'intérieur du BOF sont un problème d'auteur de BOF (ou d'une API Beacon plus riche qui expose les stubs de votre implant). ScoffLdr rend seulement ces stubs faciles à *héberger* plus tard. Et c'est uniquement x64. Je n'ai pas prétendu le contraire.

## Pour conclure

Exécuter le BOF reste la première étape. La suivante, c'est de laisser derrière soi un processus dont la mémoire correspond aux attentes de 2026 : pas de souvenir RWX, pas de reste modifié dans le LDR quand on peut l'éviter, et un démontage qui lâche vraiment le mapping.

CoffeeLdr et COFFLoader restent la base. ScoffLdr, c'est la modernisation de la résidence que je voulais avant de câbler la même idée dans un agent PIC.

### Crédits

Rien de tout ça n'existerait sans [CoffeeLdr](https://github.com/Cracked5pider/CoffeeLdr) de C5pider et [COFFLoader](https://github.com/trustedsec/COFFLoader) de TrustedSec.
