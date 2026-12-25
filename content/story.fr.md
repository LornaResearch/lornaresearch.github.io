Lorna Research, c'est moi, 0xbbuddha, tout seul. Quand je trouve un bug avec quelqu'un, son nom est sur la CVE.

## Le nom

Lorna vient de Lorna Shore, mon groupe de metal préféré, et d'un personnage de Batman.

Avant ce site, je publiais ma recherche sous un autre pseudo, [Koshmare-Blossom](https://github.com/Koshmare-Blossom). J'avais créé ce compte parce que je voulais faire de la recherche en profondeur, comme Nightmare-Eclipse. Au bout d'un moment, avoir deux noms compliquait tout. Lorna regroupe maintenant cette recherche sous mon pseudo principal, et Koshmare-Blossom est devenu l'organisation GitHub qui garde le code de cette époque.

## Ce que je fais

Je lis des correctifs et des CVE jusqu'au code source, pour comprendre pourquoi le bug existe et ce qu'il faut vraiment pour l'exploiter. C'est ce que racontent [Dirty Frag](/fr/publications/dirty-frag-pagecache/) et [l'article sur le cross-cache](/fr/publications/cross-cache-vs-random-kmalloc-caches/).

Je réécris aussi des exploits publics, dans un autre langage ou à plus bas niveau, pour les comprendre de l'intérieur : Dirty Frag, Fragnesia, DirtyDecrypt et CIFSwitch en Go, PinTheft en assembleur x86_64. Ils sont dans l'organisation [Koshmare-Blossom](https://github.com/Koshmare-Blossom).

Je cherche aussi mes propres failles. Trois sont dans sudo, une dans Netdata, et chacune a sa fiche sur ce site.

Et je démonte ce qui me tombe sous la main, comme le protocole Bluetooth de [mes enceintes Marshall](/fr/publications/marshall-ble-re/), ou j'écris les outils qui me manquent, comme [ScoffLdr](/fr/publications/scoffldr-modern-coff-bof-loader/).

## Comment je travaille

Chaque PoC publié ici a tourné deux fois : sur la version vulnérable, où il doit marcher, et sur la version corrigée, où il ne doit plus rien faire. Si le correctif ne bloque pas le PoC, c'est que je n'ai pas compris le bug, ou que le correctif est incomplet. Dans les deux cas, ça vaut le coup de le savoir avant de publier.

La machine et les outils sont sur la page [Setup](/fr/setup/).

## La divulgation

Quand je trouve une faille, je préviens d'abord les mainteneurs. Ce sont eux qui choisissent quand j'en parle : à la sortie du correctif, ou à la fin d'un délai qu'on fixe ensemble. Chaque fiche CVE donne la chronologie complète.
