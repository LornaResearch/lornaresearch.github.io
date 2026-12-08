import { pick, type Text } from "../i18n/pick";
import type { Lang } from "../i18n/strings";

/**
 * Publication index. To publish something:
 *  1. add an entry below,
 *  2. (optional) add the article body as src/content/publications/<slug>.<lang>.md (e.g. my-post.fr.md),
 *     one file per language. A missing language falls back to the other one.
 * title / description / disclosureStatus take a string or { en, fr }.
 * kind: "research" puts an entry in the home Research section (a CVE or any other finding) with a summary page;
 * everything else is an article in the Publications archive. Link a research entry to its write-up with `related`.
 * keyPoints: short facts shown on a research summary page, taken from the write-up.
 * Only record facts that exist: leave cve / disclosureStatus out unless they are real.
 */
export const categories = [
  "Vulnerability Research",
  "CVE",
  "Reverse Engineering",
  "Technical Analysis",
  "Security Advisory",
] as const;

export type Category = (typeof categories)[number];

/** Official advisory data, shown as a recap page. Copy it from the published advisory, never estimate. */
export interface Advisory {
  title: string;
  product: string;
  affected: string;
  cwe: { id: string; name: string }[];
  cvss: { score: number; severity: string; vector: string };
  published: string; // ISO yyyy-mm-dd
  credit: string;
  description: string;
  source: { label: string; url: string };
  references: string[];
  repo?: string; // GitHub "owner/name" of the affected project; its live star count is shown
  logo?: string; // vendor logo for a light background, under public/images/vendors
}

export interface Publication {
  slug: string;
  kind?: "research"; // default: article
  title: Text;
  description: Text;
  date: string; // ISO yyyy-mm-dd
  category: Category;
  cve?: string[];
  disclosureStatus?: Text;
  featured?: boolean;
  externalUrl?: string; // for work published elsewhere
  placeholder?: boolean; // marks template content until real research is published
  advisory?: Advisory; // CVE data, for research entries that have one
  related?: string[]; // slugs of linked entries (advisory <-> write-up)
  keyPoints?: Text[]; // research summary page, for findings without an advisory
}

export const publications: Publication[] = [
  {
    slug: "cve-2026-146587",
    kind: "research",
    title: {
      en: "CVE-2026-146587: Netdata Agent use-after-free via data API cardinality limit",
      fr: "CVE-2026-146587 : use-after-free dans l'API data de l'agent Netdata via cardinality_limit",
    },
    description: {
      en: "Unauthenticated heap memory disclosure in the Netdata Agent data API, triggered by combining cardinality_limit with options=details.",
      fr: "Fuite de mémoire du tas sans authentification dans l'API data de l'agent Netdata, en combinant cardinality_limit et options=details.",
    },
    date: "2026-12-07",
    category: "CVE",
    cve: ["CVE-2026-146587"],
    disclosureStatus: { en: "Coordinated, via GitHub Security Advisory", fr: "Coordonnée, via GitHub Security Advisory" },
    featured: true,
    related: ["netdata-uaf-cardinality-limit"],
    advisory: {
      title: "Netdata through 2.13.0 Use-After-Free via Data API Cardinality Limit",
      product: "Netdata Agent",
      repo: "netdata/netdata",
      logo: "/images/vendors/netdata.webp",
      affected: "netdata <= 2.13.0",
      cwe: [{ id: "CWE-416", name: "Use After Free" }],
      cvss: { score: 6.9, severity: "Medium", vector: "CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:L/VI:N/VA:L/SC:N/SI:N/SA:N" },
      published: "2026-12-07",
      credit: "0xbbuddha",
      description:
        "Netdata Agent through 2.13.0 contains a use-after-free vulnerability in query result formatting that allows unauthenticated remote attackers to read freed heap memory via the data API. Attackers can send crafted /api/v2/data or /api/v3/data requests with a low cardinality_limit and options=details to leak heap contents or crash hardened agents.",
      source: {
        label: "VulnCheck advisory",
        url: "https://www.vulncheck.com/advisories/netdata-through-2.13.0-use-after-free-via-data-api-cardinality-limit",
      },
      references: [
        "https://github.com/netdata/netdata/pull/24897",
        "https://github.com/netdata/netdata/commit/4c269621f489d6ab398988c4f73efb856ac3e473",
        "https://github.com/netdata/netdata/blob/v2.13.0/src/web/api/formatters/jsonwrap-objects-tree.c#L156",
        "https://github.com/netdata/netdata/blob/v2.13.0/src/web/api/queries/query-cardinality-limit.c#L390",
      ],
    },
  },
  {
    slug: "netdata-uaf-cardinality-limit",
    title: {
      en: "One STRING freed too many: an unauthenticated use-after-free in Netdata's query engine",
      fr: "Une STRING libérée de trop : use-after-free non authentifié dans le moteur de requêtes de Netdata",
    },
    description: {
      en: "How a single GET request to Netdata's data API makes the JSON formatter read an already freed string, and sends pieces of the heap back to the client, pointers included.",
      fr: "Comment une seule requête GET sur l'API data de Netdata fait relire au formateur JSON une chaîne déjà libérée, et renvoie au client des morceaux du tas, pointeurs compris.",
    },
    date: "2026-12-07",
    category: "Vulnerability Research",
    cve: ["CVE-2026-146587"],
    featured: true,
    related: ["cve-2026-146587"],
  },
  {
    slug: "scoffldr-modern-coff-bof-loader",
    title: {
      en: "ScoffLdr: a 2026 take on COFF / BOF loading",
      fr: "ScoffLdr : le chargement COFF / BOF version 2026",
    },
    description: {
      en: "CoffeeLdr and COFFLoader still do the job. ScoffLdr keeps that lineage and modernizes residency for 2026: no RWX, SEC_IMAGE by default, ephemeral wipe and unmap, optional Nt* ops.",
      fr: "CoffeeLdr et COFFLoader font toujours le travail. ScoffLdr garde cette lignée et modernise la résidence mémoire pour 2026 : pas de RWX, SEC_IMAGE par défaut, effacement et unmap éphémères, opérations Nt* en option.",
    },
    date: "2026-07-24",
    category: "Technical Analysis",
    related: ["research-scoffldr"],
  },
  {
    slug: "cross-cache-vs-random-kmalloc-caches",
    title: {
      en: "Cross-Cache: Beating CONFIG_RANDOM_KMALLOC_CACHES",
      fr: "Cross-cache : passer outre CONFIG_RANDOM_KMALLOC_CACHES",
    },
    description: {
      en: "Building a real UAF-to-controlled-RIP chain against a kernel hardened with CONFIG_RANDOM_KMALLOC_CACHES: why the classic same-size spray dies, how cross-cache still gets you the physical page anyway, and what actually broke on the first three attempts.",
      fr: "Une vraie chaîne, d'un UAF jusqu'au contrôle de RIP, sur un noyau durci avec CONFIG_RANDOM_KMALLOC_CACHES : pourquoi le spray classique de même taille meurt, comment le cross-cache récupère quand même la page physique, et ce qui a vraiment cassé lors des trois premières tentatives.",
    },
    date: "2026-07-14",
    category: "Vulnerability Research",
    related: ["research-cross-cache"],
  },
  {
    slug: "writing-a-naive-llvm-devirtualizer-in-go",
    title: {
      en: "Writing a Naive LLVM-based Devirtualizer in Go",
      fr: "Écrire un dévirtualiseur naïf basé sur LLVM, en Go",
    },
    description: {
      en: "Reimplementing eversinc33's LLVM devirtualizer in Go: lifting a stack VM to LLVM IR, letting the optimizer fold the virtualization away, and beating MBA, opaque predicates and real loops along the way.",
      fr: "Réimplémenter en Go le dévirtualiseur LLVM d'eversinc33 : lifter une VM à pile vers de l'IR LLVM, laisser l'optimiseur faire disparaître la virtualisation, et venir à bout au passage du MBA, des prédicats opaques et de vraies boucles.",
    },
    date: "2026-06-15",
    category: "Reverse Engineering",
    related: ["research-llvm-devirtualizer"],
  },
  {
    slug: "marshall-ble-re",
    title: {
      en: "Reverse engineering the Marshall BLE protocol",
      fr: "Reverse engineering du protocole BLE Marshall",
    },
    description: {
      en: "From the Android APK to a working Linux app: decompiling Kotlin, Just Works BLE authentication through a BlueZ agent, a two-write EQ encoding, multi-device support by characteristic detection, and a few security observations on my own devices.",
      fr: "De l'APK Android à une appli Linux fonctionnelle : décompilation Kotlin, authentification BLE Just Works via un agent BlueZ, encodage de l'EQ en deux écritures, gestion multi-appareils par détection de caractéristiques, et quelques observations sécurité sur mes propres appareils.",
    },
    date: "2026-06-07",
    category: "Reverse Engineering",
    related: ["research-marshall-ble"],
  },
  {
    slug: "dirty-frag-pagecache",
    title: {
      en: "Dirty Frag: when the Linux kernel writes into its own files",
      fr: "Dirty Frag : quand le noyau Linux écrit dans ses propres fichiers",
    },
    description: {
      en: "Five 2026 Linux LPEs, copyfail, the four dirty frag variants and pintheft, all ending with a write into the page cache of a readable file. A unified analysis of the primitive, how each path works, and how to detect and mitigate them.",
      fr: "Cinq LPE Linux de 2026, copyfail, les quatre variantes dirty frag et pintheft, qui finissent toutes par écrire dans le page cache d'un fichier lisible. Une analyse unifiée du primitif, de chaque chemin d'exploitation, et de la détection et des mitigations.",
    },
    date: "2026-06-01",
    category: "Technical Analysis",
  },
  {
    slug: "research-scoffldr",
    kind: "research",
    title: { en: "ScoffLdr", fr: "ScoffLdr" },
    description: {
      en: "A COFF / BOF loader in the CoffeeLdr and COFFLoader lineage, same object ABI, with memory residency rethought for 2026: no RWX, image-backed by default, wiped and unmapped once the BOF returns.",
      fr: "Un loader COFF / BOF dans la lignée de CoffeeLdr et COFFLoader, même ABI pour les fichiers objets, avec une résidence mémoire repensée pour 2026 : pas de RWX, adossé à une image par défaut, effacé et démappé une fois le BOF terminé.",
    },
    date: "2026-07-24",
    category: "Technical Analysis",
    related: ["scoffldr-modern-coff-bof-loader"],
    keyPoints: [
      { en: "Never RWX: the image is built writable, then hardened to RX for code and RW or RO for data.", fr: "Jamais de RWX : l'image est construite en écriture, puis durcie en RX pour le code et en RW ou RO pour les données." },
      { en: "Default residency maps a System32 DLL with SEC_IMAGE, stomps only the needed part of .text, relocates in place, then wipes and calls UnmapViewOfFile.", fr: "Par défaut, une DLL de System32 est mappée en SEC_IMAGE, seule la partie nécessaire de .text est écrasée, la relocation se fait sur place, puis tout est effacé et UnmapViewOfFile est appelé." },
      { en: "External symbols go through a real GOT, locked read-only once filled in private mode.", fr: "Les symboles externes passent par une vraie GOT, verrouillée en lecture seule une fois remplie en mode privé." },
      { en: "Memory operations sit behind a swappable table (SCOFF_OPS); --nt moves allocation, protection and free to Nt* calls.", fr: "Les opérations mémoire passent par une table interchangeable (SCOFF_OPS) ; --nt bascule allocation, protection et libération vers les appels Nt*." },
      { en: "Residency checked live in System Informer with --pause: an Image region in stomp mode, a 16 KB private R / RX allocation in private mode.", fr: "Résidence vérifiée en direct dans System Informer avec --pause : une région Image en mode stomp, une allocation privée de 16 Ko en R / RX en mode privé." },
      { en: "Limits: x64 only, and patched image pages remain visible while the BOF runs.", fr: "Limites : x64 uniquement, et les pages d'image modifiées restent visibles pendant l'exécution du BOF." },
    ],
  },
  {
    slug: "research-cross-cache",
    kind: "research",
    title: { en: "Cross-cache vs randomized kmalloc caches", fr: "Cross-cache contre les caches kmalloc randomisés" },
    description: {
      en: "Does cross-cache still work when CONFIG_RANDOM_KMALLOC_CACHES splits kmalloc into sixteen caches? Tested on a real Linux 6.12.95 build: yes, from a UAF to a KASLR leak and a controlled instruction pointer.",
      fr: "Le cross-cache fonctionne-t-il encore quand CONFIG_RANDOM_KMALLOC_CACHES éclate kmalloc en seize caches ? Testé sur une vraie build de Linux 6.12.95 : oui, d'un UAF jusqu'à une fuite KASLR et au contrôle du pointeur d'instruction.",
    },
    date: "2026-07-14",
    category: "Vulnerability Research",
    related: ["cross-cache-vs-random-kmalloc-caches"],
    keyPoints: [
      { en: "Lab: Linux 6.12.95 with CONFIG_RANDOM_KMALLOC_CACHES and CONFIG_SLAB_FREELIST_HARDENED, and a deliberately vulnerable module with a UAF on a 512-byte object.", fr: "Lab : Linux 6.12.95 avec CONFIG_RANDOM_KMALLOC_CACHES et CONFIG_SLAB_FREELIST_HARDENED, et un module volontairement vulnérable avec un UAF sur un objet de 512 octets." },
      { en: "Freeing a batch of 2000 objects took kmalloc-512 from 251 slabs to 10, sending their pages back to the buddy allocator.", fr: "Libérer un lot de 2000 objets a fait passer kmalloc-512 de 251 slabs à 10, et renvoyé leurs pages à l'allocateur buddy." },
      { en: "A spray of 20000 user_key_payload objects, living in a different random cache, reclaimed a freed note page: cross-cache type confusion.", fr: "Un spray de 20000 objets user_key_payload, qui vivent dans un autre cache aléatoire, a récupéré une page de note libérée : confusion de types cross-cache." },
      { en: "Corrupting datalen gave a 65000-byte out-of-bounds heap read and a KASLR leak through the static pointers of neighbouring struct key objects.", fr: "Corrompre datalen a donné une lecture hors bornes de 65000 octets sur le tas, et une fuite KASLR via les pointeurs statiques des struct key voisines." },
      { en: "Overwriting the pending RCU callback after KEYCTL_REVOKE put an attacker-computed value in RIP, confirmed by the kernel panic.", fr: "Écraser le callback RCU en attente après KEYCTL_REVOKE a placé une valeur calculée par l'attaquant dans RIP, confirmé par le kernel panic." },
      { en: "Exploit driver written in Go, without cgo. The final step to a root shell was not done.", fr: "Driver d'exploit écrit en Go, sans cgo. La dernière étape jusqu'au shell root n'a pas été faite." },
    ],
  },
  {
    slug: "research-llvm-devirtualizer",
    kind: "research",
    title: { en: "LLVM devirtualizer in Go", fr: "Dévirtualiseur LLVM en Go" },
    description: {
      en: "A Go reimplementation of eversinc33's approach: lift a stack VM's bytecode to LLVM IR and let the optimizer fold the virtualization away, MBA, opaque predicates and loops included.",
      fr: "Une réimplémentation en Go de l'approche d'eversinc33 : lifter le bytecode d'une VM à pile vers de l'IR LLVM et laisser l'optimiseur faire disparaître la virtualisation, MBA, prédicats opaques et boucles compris.",
    },
    date: "2026-06-15",
    category: "Reverse Engineering",
    related: ["writing-a-naive-llvm-devirtualizer-in-go"],
    keyPoints: [
      { en: "One basic block per VM instruction, and the VM stack kept in memory as an alloca, so mem2reg and sroa build the SSA form.", fr: "Un bloc de base par instruction de la VM, et la pile de la VM gardée en mémoire dans un alloca, pour que mem2reg et sroa construisent la forme SSA." },
      { en: "opt -O1 reduces about 1280 lines of lifted IR to 121; instcombine cancels the XOR key and the flag reads straight from the comparisons.", fr: "opt -O1 réduit environ 1280 lignes d'IR lifté à 121 ; instcombine annule la clé XOR et le flag se lit directement dans les comparaisons." },
      { en: "Hardened handlers (MBA, opaque predicates): 1587 lines down to the same 121, same flag.", fr: "Handlers durcis (MBA, prédicats opaques) : de 1587 lignes aux mêmes 121, même flag." },
      { en: "A real loop with VM locals is fully unrolled into a chain of xor and one final compare.", fr: "Une vraie boucle avec des variables locales de la VM est entièrement déroulée en une chaîne de xor et une seule comparaison finale." },
      { en: "LLVM is driven through textual IR and os/exec, since the cgo binding would not link against LLVM 22.", fr: "LLVM est piloté via de l'IR textuel et os/exec, le binding cgo refusant de linker contre LLVM 22." },
      { en: "Code published as unveil.", fr: "Code publié sous le nom unveil." },
    ],
  },
  {
    slug: "research-marshall-ble",
    kind: "research",
    title: { en: "Marshall BLE protocol", fr: "Protocole BLE Marshall" },
    description: {
      en: "The proprietary BLE control protocol of Marshall / Zound Industries devices, reversed from the Android app and reimplemented as a Linux CLI and GUI, with public protocol documentation.",
      fr: "Le protocole de contrôle BLE propriétaire des appareils Marshall / Zound Industries, reversé depuis l'appli Android et réimplémenté en CLI et GUI Linux, avec une documentation publique du protocole.",
    },
    date: "2026-06-07",
    category: "Reverse Engineering",
    related: ["marshall-ble-re"],
    keyPoints: [
      { en: "Control goes through a GATT channel on the BLE transport, separate from the classic transport that carries A2DP audio; Zound UUIDs follow 0000{CODE}-1337-1dea-feed-c0ffee70c0de.", fr: "Le contrôle passe par un canal GATT sur le transport BLE, distinct du transport classique qui porte l'audio A2DP ; les UUID Zound suivent 0000{CODE}-1337-1dea-feed-c0ffee70c0de." },
      { en: "Writes fail until a NoInputNoOutput agent is registered with BlueZ, so Just Works pairing can complete.", fr: "Les écritures échouent tant qu'aucun agent NoInputNoOutput n'est enregistré auprès de BlueZ pour terminer l'appairage Just Works." },
      { en: "Changing the EQ takes two writes on the same characteristic: ASSIGN_STEP_PRESET [0x01, step, preset], then CHANGE_ACTIVE_STEP [0x00, step].", fr: "Changer l'EQ demande deux écritures sur la même caractéristique : ASSIGN_STEP_PRESET [0x01, step, preset], puis CHANGE_ACTIVE_STEP [0x00, step]." },
      { en: "A Go implementation with a CLI and a Wails GUI adapts to each device by detecting which characteristics it really exposes.", fr: "Une implémentation en Go, avec un CLI et une GUI Wails, s'adapte à chaque appareil en détectant les caractéristiques qu'il expose réellement." },
      { en: "On my own devices: a fixed public address broadcast in the clear, and 16 of 41 characteristics declared writable without any encryption flag (actual unpaired writes not yet tested).", fr: "Sur mes propres appareils : une adresse publique fixe diffusée en clair, et 16 caractéristiques sur 41 déclarées écrivables sans aucun flag de chiffrement (écriture réelle sans appairage pas encore testée)." },
      { en: "Code and documentation published as marshall-linux and marshall-protocol.", fr: "Code et documentation publiés sous les noms marshall-linux et marshall-protocol." },
    ],
  },
];

export const sortedPublications = [...publications].sort((a, b) => b.date.localeCompare(a.date));

/** Research section: findings (CVEs or not), each with a summary page. Publications archive: articles only. */
export const research = sortedPublications.filter((p) => p.kind === "research");
/** Home splits research in two: CVEs (with advisory data) and other findings. */
export const cves = research.filter((p) => p.advisory);
export const findings = research.filter((p) => !p.advisory);
export const articles = sortedPublications.filter((p) => p.kind !== "research");

export const getPublication = (slug: string) => publications.find((p) => p.slug === slug);

const bodies = import.meta.glob<string>("../content/publications/*.md", {
  query: "?raw",
  import: "default",
});

/** Article body in `lang`, else in any other available language. */
export async function loadBody(slug: string, lang: Lang): Promise<{ body: string; lang: Lang } | undefined> {
  const order: Lang[] = [lang, ...(["en", "fr"] as Lang[]).filter((l) => l !== lang)];
  for (const l of order) {
    const load = bodies[`../content/publications/${slug}.${l}.md`];
    if (load) return { body: await load(), lang: l };
  }
  return undefined;
}

export const formatDate = (iso: string, locale = "en-GB") =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

export { pick };
