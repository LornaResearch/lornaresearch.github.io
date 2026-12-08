import { pick, type Text } from "../i18n/pick";
import type { Lang } from "../i18n/strings";

/**
 * Publication index. To publish something:
 *  1. add an entry below,
 *  2. (optional) add the article body as src/content/publications/<slug>.<lang>.md (e.g. my-post.fr.md),
 *     one file per language. A missing language falls back to the other one.
 * title / description / disclosureStatus take a string or { en, fr }.
 * kind: "research" marks a CVE: it gets a card in the home CVE section and a recap page built from `advisory`;
 * everything else is an article. Link a CVE and its write-up to each other with `related`.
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
];

export const sortedPublications = [...publications].sort((a, b) => b.date.localeCompare(a.date));

/** CVEs (recap pages) and articles (the blog). */
export const cves = sortedPublications.filter((p) => p.kind === "research");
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
