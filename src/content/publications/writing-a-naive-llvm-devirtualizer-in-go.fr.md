J'ai une manie : prendre quelque chose d'écrit dans un langage et le réécrire dans un autre, juste pour découvrir ce que l'original cachait. Cette fois, la victime est le [dévirtualiseur naïf basé sur LLVM d'eversinc33](https://eversinc33.com/2026/05/07/llvm-devirtualizer). L'original est en C++. Je voulais le lifter en Go.

Ce qui est intéressant dans cet article, ce n'est pas le C++. C'est l'astuce : on n'écrit pas de désobfuscateur du tout. On traduit le bytecode de la machine virtuelle en IR LLVM, on le donne à `opt`, et c'est l'optimiseur du compilateur lui-même qui supprime la virtualisation. Le code intelligent est déjà écrit. Il est livré avec clang.

La question à laquelle je voulais vraiment répondre était donc : combien de code à moi, au minimum, faut-il écrire pour que `opt` réduise un vérificateur de flag virtualisé à de simples comparaisons ? Go s'avère être un bon langage pour y répondre, justement parce qu'il n'a pas de vraie API LLVM. Cette contrainte oblige le design à rester honnête.

![Pipeline de dévirtualisation : le bytecode de la VM est lifté en IR LLVM verbeux, puis opt le réduit en IR propre](/images/articles/writing-a-naive-llvm-devirtualizer-in-go/devirt-pipeline.svg)
*Le pipeline complet. Le lifter est volontairement naïf ; c'est opt qui fait le vrai travail.*

## Ce qu'est une protection par virtualisation

Un protecteur à base de VM ne cache pas votre fonction. Il la remplace. Au lieu de `cmp`/`je` natifs, votre logique est compilée en bytecode pour une machine virtuelle maison, et le binaire embarque un interpréteur pour cette VM. Au désassemblage, on voit la boucle de dispatch de l'interpréteur et un blob d'octets, pas la logique. Pour comprendre le programme, il faut d'abord comprendre la VM, puis exécuter son bytecode à la main. C'est le mur que des protecteurs comme VMProtect, Themida ou BinaryShield dressent devant vous.

Notre cible est une petite machine à pile. Voici son jeu d'instructions complet :

```go
const (
	OP_PUSH   byte = 0x01 // push imm (i64)
	OP_LOADIN byte = 0x02 // push input[idx]
	OP_ADD    byte = 0x03
	OP_SUB    byte = 0x04
	OP_XOR    byte = 0x05
	OP_MUL    byte = 0x06
	OP_CMP    byte = 0x07 // a, b -> (a == b) ? 1 : 0
	OP_AND    byte = 0x08
	OP_JZ     byte = 0x09 // pop; if zero, jump
	OP_JMP    byte = 0x0A
	OP_RET    byte = 0x0B // pop -> return value
)
```

Le crackme qu'elle exécute vérifie le flag octet par octet, sauf que chaque octet est d'abord XORé avec une clé qui dépend de sa position, si bien que les octets attendus n'apparaissent jamais comme constantes dans le bytecode :

```go
// for each i: if (input[i] ^ key[i]) != (flag[i] ^ key[i]) return 0
for i := 0; i < len(flag); i++ {
	k := int64(keyByte(i))
	ct := int64(flag[i]) ^ k // obfuscated expected value
	p = append(p,
		loadin(byte(i)),
		push(k),
		instr(OP_XOR),
		push(ct),
		instr(OP_CMP),
		jump(OP_JZ, "fail"),
	)
}
```

Un reverseur qui fixe le bytecode assemblé ne voit que des `loadin`, un `xor` avec une clé quelconque, et une comparaison avec un octet chiffré quelconque. Le flag n'y est pas.

## Le plan : lifter, pas interpréter

L'approche naïve tient en une phrase. Pour chaque instruction de la VM, on émet l'IR LLVM qui réalise la même opération, puis on lance l'optimiseur. On ne simplifie jamais rien nous-mêmes. Deux choix de conception font que ça marche, et ce sont le genre de choix auxquels on ne croit qu'après avoir regardé `opt` les mâcher.

### Choix 1 : un bloc de base par instruction

On ne fait aucun effort pour retrouver la structure du flot de contrôle. Chaque offset du bytecode reçoit son propre bloc de base LLVM. Les instructions séquentielles se terminent par un branchement explicite vers le bloc suivant. Les sauts branchent vers le bloc de l'offset cible. Ça a l'air absurde : des centaines de blocs qui contiennent chacun deux ou trois instructions. `simplifycfg` les refusionne tous plus tard. Retrouver la structure, c'est le travail de l'optimiseur, pas le mien.

### Choix 2 : la pile de la VM vit dans l'IR

C'est l'idée porteuse, et c'est là que ma première tentative est morte, exactement comme l'article d'origine l'annonçait.

Mon réflexe de développeur Go était de garder la pile de la VM sous forme de slice Go de valeurs LLVM au moment du lift : empiler une valeur SSA, la dépiler plus tard, la brancher directement dans l'instruction suivante. C'est de la comptabilité côté hôte. Elle casse dès que le flot de contrôle se divise. Une valeur empilée dans un bloc et dépilée dans un autre n'est pas dominée par son utilisation, et le SSA s'effondre. On finit par devoir reconstruire les nœuds phi à la main à chaque point de jonction, ce qui est précisément le problème qu'on voulait faire résoudre par le compilateur.

La solution, c'est d'arrêter de faire le malin. On met la pile en mémoire :

```go
// entry block, once
l.emit("%%stack = alloca [256 x i64]")
l.emit("%%sp = alloca i64")
l.emit("store i64 0, ptr %%sp")
```

`push` et `pop` deviennent des load/store sur cet `alloca`. Voici `push` :

```go
func (l *lifter) pushVal(val string) {
	sp := l.reg()
	l.emit("%s = load i64, ptr %%sp", sp)
	slot := l.reg()
	l.emit("%s = getelementptr [256 x i64], ptr %%stack, i64 0, i64 %s", slot, sp)
	l.emit("store i64 %s, ptr %s", val, slot)
	nsp := l.reg()
	l.emit("%s = add i64 %s, 1", nsp, sp)
	l.emit("store i64 %s, ptr %%sp", nsp)
}
```

Ça génère un IR spectaculairement verbeux. Chaque `push`, c'est deux loads, un GEP et deux stores. Chaque opération de la VM touche plusieurs fois la mémoire. Tant mieux. C'est tout l'intérêt. En gardant la pile en mémoire plutôt que dans mon code Go, je donne à LLVM un problème qu'il résout extrêmement bien : `mem2reg` et `sroa` promeuvent ces allocas en registres SSA et insèrent des nœuds phi partout où le flot de contrôle se rejoint. La pile sur laquelle je refusais de raisonner est raisonnée gratuitement, et correctement, par la partie du compilateur dont le métier est l'analyse de dominance.

Les lifters d'opcodes eux-mêmes sont ennuyeux, et c'est ce qu'on veut. `LOADIN` :

```go
case OP_LOADIN:
	p := l.reg()
	l.emit("%s = getelementptr i8, ptr %%input, i64 %d", p, d.idx)
	b := l.reg()
	l.emit("%s = load i8, ptr %s", b, p)
	z := l.reg()
	l.emit("%s = zext i8 %s to i64", z, b)
	l.pushVal(z)
```

`CMP` dépile deux valeurs, les compare et empile le booléen. `JZ` en dépile une et émet un `br i1`. `RET` dépile et retourne. C'est tout le lifter. Pas de pattern matching, pas de règles peephole, aucune connaissance de ce que fait le programme.

## Regarder la VM se dissoudre

En liftant le crackme de base, on obtient environ 1280 lignes d'IR, presque entièrement composées de trafic sur la pile. Ensuite :

```bash
opt -O1 -S vm.ll -o vm.opt.ll
```

Il en ressort 121 lignes. La pile a disparu. Et voici la partie qui compte :

```llvm
entry:
  %t2 = load i8, ptr %input, align 1
  %t33 = icmp eq i8 %t2, 103
  br i1 %t33, label %op_0019, label %op_01cc

op_0019:
  %t43 = getelementptr i8, ptr %input, i64 1
  %t44 = load i8, ptr %t43, align 1
  %t75 = icmp eq i8 %t44, 48
  br i1 %t75, label %op_0032, label %op_01cc
```

Regardez ce qu'est devenue l'obfuscation. Le bytecode calculait `input[i] ^ key[i]` et le comparait à `flag[i] ^ key[i]`. `instcombine` sait que `a ^ k == b ^ k` équivaut simplement à `a == b`, donc il a annulé la clé des deux côtés. Les comparaisons portent maintenant directement sur les octets du flag en clair : 103, c'est `g`, 48, c'est `0`, 95, c'est `_`. Lisez les constantes le long de la chaîne et le flag tombe : `g0_d3virt_w1th_g0!`. Nous n'avons pas écrit une seule ligne de code qui connaisse le XOR.

C'est toute la thèse. Représentez fidèlement la sémantique dans l'IR, et l'optimiseur fait la désobfuscation, parce que pour l'optimiseur il n'y a pas d'obfuscation, seulement du code redondant.

## Durcir les handlers, et voir ce qui survit

Un vrai protecteur n'émet pas un XOR à nu. J'ai donc ajouté un mode `hard` avec deux astuces classiques, pour voir ce qu'`opt` balaie d'un revers de main.

**Mixed Boolean-Arithmetic.** Au lieu de `xor`, le handler calcule `(a | b) - (a & b)`, une identité MBA de `a ^ b`. Le lifter émet littéralement les `or`/`and`/`sub` :

```go
case OP_XOR_MBA:
	b := l.popVal()
	a := l.popVal()
	or := l.reg(); l.emit("%s = or i64 %s, %s", or, a, b)
	an := l.reg(); l.emit("%s = and i64 %s, %s", an, a, b)
	r := l.reg();  l.emit("%s = sub i64 %s, %s", r, or, an)
	l.pushVal(r)
```

`instcombine` replie `(a | b) - (a & b)` directement en `xor`. Toutes les identités MBA ne meurent pas aussi facilement, c'est une course à l'armement avec sa propre littérature, mais les plus courantes, LLVM les connaît déjà.

**Prédicats opaques.** Chaque comparaison est enveloppée dans un branchement gardé par `((x | 1) & 1) == 1`, toujours vrai, qui mène à un bloc mort rempli d'arithmétique bidon. Le lifter l'émet honnêtement, branche vraie et branche bidon comprises. LLVM prouve que le prédicat vaut constamment `true`, supprime le bloc bidon, et `dce` retire l'arithmétique devenue morte.

L'IR verbeux du mode `hard` démarre à environ 1590 lignes. Après `-O1`, on retrouve les mêmes 121 lignes que pour la version de base, et le flag récupéré est identique. Le durcissement a ajouté du bruit au bytecode sans rien changer au résultat. Ça vaut la peine de s'y arrêter : du point de vue de l'optimiseur, le MBA et les prédicats opaques ne sont que du code mort de plus.

Comme je pilote les passes depuis Go, je peux afficher la réduction passe par passe et regarder la VM se défaire :

```text
pipeline                           lines
(raw lift)                         1587
mem2reg                            1365
+sroa                              1365
+sccp,instcombine                  887
+gvn,simplifycfg,dce               287
full -O1                           121
```

![Histogramme du nombre de lignes d'IR LLVM après chaque passe d'optimisation, qui passe de 1587 à 121](/images/articles/writing-a-naive-llvm-devirtualizer-in-go/devirt-reduction.svg)
*Chaque passe retire une couche reconnaissable de la virtualisation.*

`mem2reg` promeut le pointeur de pile, `sccp` transforme en constantes les indices de pile devenus scalaires, `sroa` fait éclater le tableau de la pile en registres individuels, `instcombine` annule le XOR et le MBA, et `simplifycfg` écrase la soupe d'un bloc par instruction. Chaque passe accomplit exactement une partie reconnaissable de la dévirtualisation.

## Les boucles marchent vraiment, et c'est la vraie surprise

Une vérification de flag à plat, c'est le cas facile. Le test honnête, c'est une boucle, parce que c'est là que mon astuce naïve de « pile en mémoire » paie ou explose. Le mode `loop` ajoute donc des variables locales (`LDLOC`/`STLOC`) et un saut arrière, et calcule une somme de contrôle XOR glissante :

```text
acc := 0
for i := 0; i < LEN; i++ { acc ^= input[i] }
return acc == CHECKSUM
```

Le compteur de boucle et l'accumulateur vivent dans les variables locales de la VM, que je matérialise dans l'IR de la même façon que la pile : un `alloca [16 x i64]`. On a maintenant une vraie boucle qui transporte un état à travers une arête arrière. C'est précisément la situation où la comptabilité de pile côté hôte exige des nœuds phi écrits à la main. Avec l'état en mémoire, `mem2reg` insère lui-même ces nœuds phi quand il promeut les variables locales. Je n'écris pas un seul phi.

Après `-O1`, la VM a de nouveau disparu. LLVM a promu les variables locales en SSA, a vu que le nombre d'itérations était fixe, et a entièrement déroulé la boucle en une chaîne de `xor` qui se termine par une seule comparaison avec la constante de la somme de contrôle. L'interpréteur, la pile, les variables locales, l'arête arrière : tout s'est replié en arithmétique linéaire sur l'entrée.

## Piloter LLVM depuis Go

Le seul endroit où Go m'a résisté, c'était pour parler à LLVM tout court. Le choix naturel est le binding cgo, `tinygo.org/x/go-llvm`. Il se télécharge et compile sans souci contre les en-têtes de LLVM 22, puis refuse de linker : le binding est câblé sur `-lLLVM-20`, et l'édition de liens meurt sur des références non définies à `PassBuilder` et `DILocation`. Le faire fonctionner implique de reconstruire le binding contre le LLVM installé. C'est un rasage de yak sans aucun bénéfice pour ce projet.

J'ai donc fait la chose ennuyeuse qui marche vraiment : émettre l'IR sous forme de texte et piloter `opt` et `clang` via `os/exec`. Le lifter écrit un fichier `.ll`, Go lance le pipeline de passes, grep les comparaisons `icmp eq i8` restantes pour reconstruire le flag, puis compile l'IR optimisé et l'exécute contre le flag récupéré, pour prouver que le lift a préservé la sémantique :

```text
check("g0_d3virt_w1th_g0!") = 1  -> PASS
check("xxxxxxxxxxxxxxxxxx") = 0  -> FAIL
```

Émettre de l'IR textuel s'est aussi révélé être le choix le plus instructif. Aucune API ne cache ce qui est généré. On voit chaque `getelementptr` et chaque load redondant, et c'est justement pour ça que l'avant/après est aussi frappant.

## Ce que j'en ai vraiment appris

Le lifter, c'est quelques centaines de lignes de Go qui ne savent rien de la cryptographie, de la reconstruction du flot de contrôle ou de la désobfuscation. Toute cette intelligence est empruntée à `opt`. Les deux idées qui portent toute la technique sont : représenter fidèlement la sémantique de la VM dans l'IR, et garder l'état de la VM en mémoire pour que la construction SSA du compilateur gère le flot de contrôle à votre place. Réussissez ces deux points, et le MBA, les prédicats opaques et les boucles cessent d'être des obstacles, parce qu'aucun ne survit au contact d'un optimiseur qui les traite comme du code redondant ordinaire.

C'est de la dévirtualisation « naïve », et elle a de vraies limites. Elle suppose qu'on a déjà suffisamment reversé la VM pour lifter correctement chaque handler, ce qui, face à un protecteur commercial, représente l'essentiel du travail. Elle ne gère ni le bytecode auto-modifiant, ni les handlers dont la sémantique dépend d'un état d'exécution impossible à modéliser statiquement. Mais pour comprendre la forme du problème, le réécrire dans un langage sans API LLVM était le bon choix. Ça n'a laissé aucun endroit où cacher l'astuce.

Le code de cet article est sur GitHub : [unveil](https://github.com/Koshmare-Blossom/unveil).

À chacun son dû : l'approche et l'implémentation C++ d'origine sont celles d'[eversinc33](https://eversinc33.com/2026/05/07/llvm-devirtualizer). Je voulais juste la voir en Go.
