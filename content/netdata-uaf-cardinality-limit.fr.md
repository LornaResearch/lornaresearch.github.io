## En deux mots

Netdata est un agent de monitoring open source qui tourne sur des millions de machines. Par défaut, il expose un serveur web sur le port 19999. En auditant son moteur de requêtes, j'ai trouvé un use-after-free qu'on déclenche avec une seule requête GET, sans authentification, sur `/api/v2/data` (et `/api/v3/data`).

Le mécanisme tient en une phrase. La réduction `cardinality_limit` libère le résultat de requête d'origine, y compris les objets `STRING` qui portent les noms des dimensions groupées, puis le formateur JSON de la sortie détaillée (`options=details`) relit l'un de ces `STRING` déjà libérés. Sur un build normal, ça se traduit par une fuite de mémoire du tas vers le client, pointeurs bruts compris. Sous un allocateur durci ou un sanitizer, l'agent crashe.

VulnCheck a coté la faille 6.9 (MEDIUM, CVSS 4.0). Je l'ai signalée de manière coordonnée via un GitHub Security Advisory, et elle porte aujourd'hui l'identifiant CVE-2026-146587. Le [récapitulatif de la CVE](/publications/cve-2026-146587) reprend les données officielles.

## Une API data ouverte à tous

Sur une installation par défaut, l'agent n'active pas la protection par bearer token. Les endpoints de données (`/api/v1/data`, `/api/v2/data`, `/api/v3/data`, `weights`, `contexts`, etc.) se contentent du niveau d'accès `HTTP_ACCESS_ANONYMOUS_DATA`, que n'importe quel client non authentifié obtient. Si vous pouvez joindre le port web (TCP 19999 par défaut), vous pouvez interroger ces endpoints.

Tout ce qui suit se passe donc à distance et sans aucune authentification.

> Je n'ai pas trouvé ce bug en lisant le code. Je l'ai trouvé en fuzzant un agent compilé avec `-DENABLE_ADDRESS_SANITIZER=On`, avec des requêtes biaisées vers les combinaisons `group_by` + `cardinality_limit` + `options=details`. Un build release ne crashe pas, parce que l'arène mémoire absorbe l'accès. Sans le sanitizer, ce bug m'aurait échappé.

![Mème Drake. Non : relire le moteur de requêtes de Netdata ligne par ligne. Oui : laisser ASan relire à ma place pendant que je dors.](/images/articles/netdata/meme-drake.fr.webp)
*Ma méthodologie, résumée honnêtement.*

## Ce que fait cardinality_limit

Le résultat d'une requête Netdata vit dans une structure `RRDR` (round-robin database result) : un ensemble de dimensions, chacune avec ses tableaux de valeurs et ses métadonnées (noms, options, unités…). Quand la requête utilise un `group_by`, chaque dimension du résultat reçoit un nom groupé, stocké dans un objet `STRING`, c'est-à-dire une chaîne internée à comptage de références.

`cardinality_limit` plafonne le nombre de dimensions renvoyées. Si le résultat en contient davantage, `rrd2rrdr_cardinality_limit()` construit un nouveau `RRDR` réduit, puis libère l'original :

```c
// src/web/api/queries/query-cardinality-limit.c:390
    // Free the original RRDR
    rrdr_free(owa, r);
    return new_r;
```

Et `rrdr_free()` libère bien les noms de dimensions de ce `RRDR` d'origine :

```c
// src/web/api/queries/rrdr.c:66
    string_freez(r->di[d]);
    string_freez(r->dn[d]);   // le STRING du nom de dimension groupée est libéré ici
    string_freez(r->du[d]);
```

## La cause : un pointeur qui survit à sa chaîne

Au moment du `group_by`, ce même objet `STRING` a aussi été rangé dans l'état par métrique du `QUERY_TARGET`, qui est partagé :

```c
// src/web/api/queries/query-group-by-init.c:476
    qm->grouped_as.name = entries[pos].name;
```

Personne ne met ce pointeur à jour ni ne reprend de référence quand le `RRDR` d'origine est libéré. Le `QUERY_TARGET`, lui, survit à la réduction. À partir de là, `qm->grouped_as.name` pointe sur une `STRING` libérée.

Il suffit ensuite que le client demande la sortie détaillée (`options=details`) : le formateur v2 qui construit l'arbre d'objets détaillé déréférence ce pointeur.

```c
// src/web/api/formatters/jsonwrap-objects-tree.c:156
    buffer_json_member_add_string(wb, "as", string2str(qm->grouped_as.name));  // use-after-free
```

Mis bout à bout, ça donne trois étapes :

```text
group_by            ->  qm->grouped_as.name = STRING "nom_groupé"
cardinality_limit   ->  rrdr_free(r)  =>  string_freez(nom_groupé)   [LIBÉRÉ]
options=details     ->  string2str(qm->grouped_as.name)              [USE-AFTER-FREE]
```

Il n'y a ici ni erreur de parsing ni dépassement de borne. Le pointeur reste parfaitement valide du point de vue du type ; c'est la mémoire derrière qui a été rendue à l'allocateur entre-temps. Pour voir ce genre de bug en lisant le code, il faut suivre la durée de vie d'un objet à travers deux sous-systèmes (la réduction et le formatage), et une lecture rapide n'y suffit pas.

![Mème du plan de Gru. Grouper les dimensions ; les réduire avec cardinality_limit ; relire leurs noms pour options=details ; et Gru qui comprend, devant la même étape répétée.](/images/articles/netdata/meme-gru.fr.webp)
*Le plan était parfait jusqu'à la troisième étape.*

## Une requête, un crash sous ASan

Une seule requête GET non authentifiée suffit. Inutile de préciser un contexte : sans `contexts=`, la requête porte sur tous les contextes, ce qui produit assez de dimensions groupées pour dépasser la limite.

```bash
curl -s 'http://TARGET:19999/api/v2/data?after=-1&aggregation=count&options=unaligned,details,objectrows&time_group_options=0x7fffffff&group_by_label=ratio&cardinality_limit=5'
```

Sur un agent compilé avec AddressSanitizer, la requête provoque un abort immédiat (reproduit 3 fois sur 3). La trace, abrégée :

```text
==ERROR: AddressSanitizer: heap-use-after-free READ of size 1
  #0 buffer_json_strcat                  src/libnetdata/buffer/buffer.h:307
  #3 query_target_detailed_objects_tree  src/web/api/formatters/jsonwrap-objects-tree.c:156
  #4 rrdr_json_wrapper_begin2            src/web/api/formatters/jsonwrap-v2.c:540
  #7 api_v23_data_internal               src/web/api/v2/api_v2_data.c:246

freed by thread T... here:
  #3 string_freez                        src/libnetdata/string/string.c:389
  #4 rrdr_free                           src/web/api/queries/rrdr.c:66
  #5 rrd2rrdr_cardinality_limit          src/web/api/queries/query-cardinality-limit.c:390
```

Chaque paramètre a son rôle. `cardinality_limit=5` déclenche la réduction, donc le free. `options=details` fait émettre l'arbre d'objets qui relit `grouped_as.name`. `group_by_label=ratio` et `aggregation=count` produisent les dimensions groupées. La même requête fonctionne à l'identique sur `/api/v3/data`.

![Mème This is fine : le chien assis dans une pièce en flammes. Légende : le build release, juste après cardinality_limit=5.](/images/articles/netdata/meme-fine.fr.webp)
*Pas de crash ne veut pas dire pas de bug.*

## Sur l'image officielle : le tas qui fuit

Un crash sous sanitizer, c'est satisfaisant, mais ce qui m'intéressait vraiment, c'était le comportement de l'image officielle `netdata/netdata:stable`. Et là, la mémoire fuit. Comme `options=details` émet `grouped_as.name` pour chaque métrique, le bloc libéré finit réalloué, puis recopié tel quel par `buffer_json_strcat` dans les champs `"as"` du JSON de réponse.

Pour en avoir le cœur net, j'ai comparé la même requête avec et sans `cardinality_limit` (5 essais sur 5) :

```text
...&format=json2                       ->  0 octet non imprimable
...&format=json2&cardinality_limit=5   ->  ~1700 à 5000 octets (mémoire du tas)
```

Les octets qui fuient atterrissent dans les champs `"as"`. On y trouve deux choses.

D'abord, des morceaux de chaînes voisines sur le tas, récupérés dans le bloc libéré : des identifiants internes au processus qui n'apparaissent nulle part dans la requête, comme des chemins `/proc/...`, des noms de services systemd ou des noms de métriques internes du framework de plugins. C'est bien de la mémoire du démon, et pas un écho de ce que j'ai envoyé.

Ensuite, des pointeurs vivants. L'agent n'échappe que `"`, `\\` et les caractères de contrôle sous `0x20`, si bien que les octets de pointeurs passent. J'ai reconstruit les adresses little-endian à partir d'une réponse, puis je les ai confrontées au `/proc/<pid>/maps` d'un build équivalent : les 31 candidats sur 31 tombent dans des régions mappées, à la fois `[heap]` et `libc.so.6`. Un client non authentifié obtient donc de quoi défaire complètement l'ASLR.

![Mème Panik, Kalm, Panik. Panik : la réponse JSON contient des octets non imprimables. Kalm : c'est juste des bouts de chaînes du tas. Panik : il y a aussi des pointeurs vers [heap] et libc.](/images/articles/netdata/meme-panik.fr.webp)
*Mon état d'esprit pendant l'analyse de la fuite.*

Le déni de service reste secondaire. Sous un allocateur durci (avec pages de garde) ou sur un build sanitizer, la lecture pendante fait tomber l'agent. Sur un conteneur stock, le crash dépend de l'état du tas et n'est pas fiable, alors que la fuite, elle, se produit à chaque requête vulnérable. C'est aussi pour cette raison que VulnCheck a coté la confidentialité en Low (6.9). De mon côté, j'avais proposé un impact High sur la confidentialité.

## Le petit frère : une lecture hors bornes sur l'API v1

La même cause racine produit un second bug sur le chemin v1. Certains formateurs itèrent sur `qt->query.used`, le nombre de dimensions d'origine, au lieu du compte réduit du `RRDR`. Or le `RRDR` réduit a un tableau d'options `od[]` de taille `cardinality_limit`, et `jsonwrap-v1.c` le parcourt jusqu'au compte d'origine. On obtient une lecture hors bornes (CWE-125) :

```bash
curl -s 'http://TARGET:19999/api/v1/data?chart=system.cpu&cardinality_limit=1&options=jsonwrap'
```

```text
==ERROR: AddressSanitizer: heap-buffer-overflow READ of size 1
  #0 query_target_metrics_latest_values  src/web/api/formatters/jsonwrap-v1.c:64
  #4 api_v1_data                          src/web/api/v1/api_v1_data.c:178
alloué par: onewayalloc_mallocz -> rrdr_create (rrdr.c:144)
            -> rrd2rrdr_cardinality_limit (query-cardinality-limit.c:110)
```

La classe diffère (CWE-125 au lieu de CWE-416), l'endpoint aussi (v1 au lieu de v2/v3), mais la cause racine et le correctif sont les mêmes. Je l'ai donc signalée comme variante liée dans le même advisory, et non comme une CVE séparée.

![Mème des deux boutons. Bouton un : itérer sur r->d. Bouton deux : itérer sur qt->query.used. L'homme qui transpire : jsonwrap-v1.c.](/images/articles/netdata/meme-buttons.fr.webp)
*Il a choisi le mauvais bouton.*

## Le correctif

Le fond du problème, c'est que les formateurs lisent les métadonnées de dimensions à travers le `QUERY_TARGET` partagé, alors que la réduction a pu libérer le `RRDR` d'origine entre-temps. Dans mon rapport, j'avais proposé trois pistes :

1. itérer sur le compte réel de dimensions du `RRDR` courant (`r->d`) plutôt que sur `qt->query.used`, ce qui ferme à la fois l'UAF v2/v3 et la lecture hors bornes v1 ;
2. dupliquer (`string_dup()`) les noms de dimensions groupées dans le `RRDR` réduit ou le `QUERY_TARGET`, pour que la propriété survive au `rrdr_free()` ;
3. repousser le `rrdr_free()` après le formatage de la réponse.

L'équipe Netdata a corrigé le problème dans la [PR #24897](https://github.com/netdata/netdata/pull/24897), mergée le 23 novembre 2026 ([commit 4c26962](https://github.com/netdata/netdata/commit/4c269621f489d6ab398988c4f73efb856ac3e473)). Les métriques groupées ne gardent plus de pointeurs empruntés vers le nom, l'id et les unités de la dimension, seulement son index dans le résultat. La réduction remappe cet index, et le champ `"as"` est lu dans le résultat effectivement formaté. Dans les tests de la PR, le build ASan qui abortait 3 fois sur 3 répond désormais normalement 3 fois sur 3.

Ce bug pose surtout une question de propriété. Dès qu'un objet circule entre plusieurs sous-systèmes (ici la requête, sa réduction et son formatage), il faut pouvoir dire qui possède sa mémoire et jusqu'à quand. Ici, la réduction pensait posséder les `STRING` et les libérait, pendant que le formateur pensait pouvoir encore les lire.

![Mème du petit ami distrait. Le formateur JSON se retourne vers une STRING déjà libérée, sous le regard du RRDR réduit.](/images/articles/netdata/meme-boyfriend.fr.webp)
*Le bug entier, en une image.*

## Divulgation

J'ai suivi le processus de Netdata : un GitHub Security Advisory privé plutôt qu'une issue publique, avec un PoC minimal, la trace ASan et les versions affectées. Un seul advisory couvre l'UAF, qui est le finding principal, et sa variante en lecture hors bornes sur l'API v1.

- **23 novembre 2026** : correctif mergé dans Netdata ([PR #24897](https://github.com/netdata/netdata/pull/24897)).
- **7 décembre 2026** : publication de l'advisory VulnCheck et de la CVE-2026-146587.

| Champ | Valeur |
| --- | --- |
| Cible | Netdata Agent (FOSS), versions ≤ 2.13.0 |
| Classe | CWE-416 (use-after-free), avec pour conséquence CWE-200 (exposition d'information) |
| Vecteur | `CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:L/VI:N/VA:L/SC:N/SI:N/SA:N` |
| Score | 6.9 (MEDIUM) |
| CVE | CVE-2026-146587 |
| Advisory | [VulnCheck](https://www.vulncheck.com/advisories/netdata-through-2.13.0-use-after-free-via-data-api-cardinality-limit) |

## Ce que je retiens

Deux choses, surtout. Pour les bugs de cycle de vie, un fuzzer sous sanitizer, bien orienté vers une fonctionnalité récente et encore peu éprouvée, m'a été bien plus utile que la lecture de code. Et un impact qui paraît modeste au départ, une lecture d'un octet sur un objet libéré, peut devenir, selon le chemin par lequel il ressort, une fuite de pointeurs et une défaite de l'ASLR offertes à n'importe quel client distant.
