// Every publication. kind: "research" is a CVE page built from `advisory`; anything else is an
// article whose body is content/<slug>.<lang>.md (a missing language falls back to the other).
// Link a CVE and its article with `related`, both ways. Copy advisory facts from the official
// advisory, never estimate. title and description take a string or { en, fr }.
type Text = string | { en: string; fr?: string } | { en?: string; fr: string };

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
  timeline?: { date: string; text: Text }[]; // disclosure steps (report, fix, publication), real dates only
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
  cover?: string; // share image (1200x630 .jpg) under static/; a .webp of the full picture next to it is shown at the top of the article
}

export const publications: Publication[] = [
  {
    slug: "cve-2026-155918",
    kind: "research",
    title: {
      en: "CVE-2026-155918: privilege escalation via SSSD Defaults query failure in sudo",
      fr: "CVE-2026-155918 : élévation de privilèges dans sudo via l'échec de la requête Defaults SSSD",
    },
    description: {
      en: "sudo treated a failed SSSD cn=defaults query as harmless. A user with an SSSD sudo rule can freeze their own sudo with the cgroup v2 freezer, lose runas_default and run the command as root.",
      fr: "sudo traitait l'échec de la requête SSSD cn=defaults comme sans conséquence. Un utilisateur avec une règle sudo SSSD peut geler son propre sudo avec le freezer cgroup v2, perdre runas_default et lancer la commande en root.",
    },
    date: "2026-12-18",
    category: "CVE",
    cve: ["CVE-2026-155918"],
    related: ["sudo-sssd-cve-2026-155918"],
    advisory: {
      title: "Sudo 1.8.6 through 1.9.17p2 Privilege Escalation via SSSD Defaults Query Failure",
      product: "Sudo (SSSD backend)",
      repo: "sudo-project/sudo",
      logo: "/images/vendors/sudo-icon.webp",
      affected: "sudo >= 1.8.6, <= 1.9.17p2",
      cwe: [{ id: "CWE-636", name: "Not Failing Securely ('Failing Open')" }],
      cvss: { score: 7.3, severity: "High", vector: "CVSS:4.0/AV:L/AC:H/AT:P/PR:L/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N" },
      published: "2026-12-18",
      timeline: [
        { date: "2026-12-15", text: { en: "Reported privately to the maintainer, by email", fr: "Signalée en privé au mainteneur, par email" } },
        { date: "2026-12-18", text: { en: "First fix pushed (202323b), retested: still root", fr: "Premier correctif poussé (202323b), retesté : toujours root" } },
        { date: "2026-12-18", text: { en: "Second fix pushed (f18a2a7), retested: attack refused", fr: "Second correctif poussé (f18a2a7), retesté : attaque refusée" } },
        { date: "2026-12-18", text: { en: "CVE assigned by VulnCheck", fr: "CVE attribuée par VulnCheck" } },
      ],
      credit: "0xbbuddha",
      description:
        "Sudo 1.8.6 through 1.9.17p2 contains a privilege escalation vulnerability that allows local users to bypass site Defaults settings because sudo_sss_getdefs() treats failed SSSD cn=defaults queries as non-fatal. Users with an SSSD sudo rule can freeze their sudo process via the cgroup v2 freezer until sssd_sudo drops the connection, losing runas_default and running commands as root.",
      source: {
        label: "VulnCheck advisory",
        url: "https://www.vulncheck.com/advisories/sudo-1.8.6-through-1.9-17p2-privilege-escalation-via-sssd-defaults-query-failure",
      },
      references: [
        "https://github.com/sudo-project/sudo/commit/202323bcec3d0b150a24e0f50873ffc98e55ee74",
        "https://github.com/sudo-project/sudo/commit/f18a2a7479d03cb101b9850ac7cec35c42ac3a3b",
        "https://github.com/sudo-project/sudo/blob/v1.9.17p2/plugins/sudoers/sssd.c#L759-L774",
        "https://github.com/sudo-project/sudo/blob/v1.9.17p2/plugins/sudoers/sudoers.c#L247-L254",
      ],
    },
  },
  {
    slug: "cve-2026-155025",
    kind: "research",
    title: {
      en: "CVE-2026-155025: double free via DSO-based intercept cleanup in sudo",
      fr: "CVE-2026-155025 : double free dans le nettoyage de l'intercept DSO de sudo",
    },
    description: {
      en: "A command run under intercept or log_subcmds can skip the InterceptHello exchange and make sudo's root front end read freed memory, then free it a second time.",
      fr: "Une commande lancée sous intercept ou log_subcmds peut sauter l'échange InterceptHello et faire relire de la mémoire libérée au front-end root de sudo, puis la libérer une seconde fois.",
    },
    date: "2026-12-17",
    category: "CVE",
    cve: ["CVE-2026-155025"],
    related: ["sudo-intercept-double-free"],
    advisory: {
      title: "Sudo 1.9.9 through 1.9.17p2 Double Free via DSO-Based Intercept Cleanup",
      product: "Sudo (intercept)",
      repo: "sudo-project/sudo",
      logo: "/images/vendors/sudo-icon.webp",
      affected: "sudo >= 1.9.9, <= 1.9.17p2",
      cwe: [{ id: "CWE-415", name: "Double Free" }],
      cvss: { score: 7.3, severity: "High", vector: "CVSS:4.0/AV:L/AC:H/AT:P/PR:L/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N" },
      published: "2026-12-17",
      timeline: [
        { date: "2026-12-14", text: { en: "Found, reproduced on Linux and FreeBSD, reported privately by email", fr: "Trouvée, reproduite sous Linux et FreeBSD, signalée en privé par email" } },
        { date: "2026-12-15", text: { en: "Fix pushed upstream (508b5673d)", fr: "Correctif poussé en amont (508b5673d)" } },
        { date: "2026-12-16", text: { en: "Final version retested on my side", fr: "Version finale retestée de mon côté" } },
        { date: "2026-12-17", text: { en: "CVE assigned by VulnCheck", fr: "CVE attribuée par VulnCheck" } },
      ],
      credit: "rnocx, 0xbbuddha, Todd C. Miller",
      description:
        "Sudo 1.9.9 through 1.9.17p2 contains a double free vulnerability in the DSO-based command intercept implementation in src/exec_intercept.c. Local users running commands under intercept or log_subcmds policies can skip the InterceptHello exchange to trigger use-after-free and double free, corrupting heap memory and crashing sudo.",
      source: {
        label: "VulnCheck advisory",
        url: "https://www.vulncheck.com/advisories/sudo-1.9.9-through-1.9-17p2-double-free-via-dso-based-intercept-cleanup",
      },
      references: [
        "https://github.com/sudo-project/sudo/commit/508b5673d73d3caece10ccc3ab46297e34337763",
        "https://github.com/sudo-project/sudo/blob/v1.9.17p2/src/exec_intercept.c#L189-L219",
      ],
    },
  },
  {
    slug: "sudo-sssd-cve-2026-155918",
    cover: "/images/articles/sudo-sssd-cve-2026-155918/cover.jpg",
    title: {
      en: "CVE-2026-155918: freeze sudo, lose the rules",
      fr: "CVE-2026-155918 : geler sudo, perdre les règles",
    },
    description: {
      en: "sudo fetches the site's Defaults and your rules from SSSD in two requests, and quietly ignored a failed first one. Freeze your own sudo with the cgroup freezer for 90 seconds and a rule meant to run as bob runs as root.",
      fr: "sudo récupère auprès de SSSD les Defaults du site et vos règles en deux requêtes, et ignorait sans bruit l'échec de la première. Gelez votre propre sudo 90 secondes avec le freezer cgroup, et une règle prévue pour bob tourne en root.",
    },
    date: "2026-12-18",
    category: "Vulnerability Research",
    cve: ["CVE-2026-155918"],
    related: ["cve-2026-155918"],
  },
  {
    slug: "sudo-intercept-double-free",
    cover: "/images/articles/sudo-intercept-double-free/cover.jpg",
    title: {
      en: "CVE-2026-155025: freed twice in sudo's intercept mode",
      fr: "CVE-2026-155025 : une closure libérée deux fois dans le mode intercept de sudo",
    },
    description: {
      en: "Two pointers to one closure, a command that hangs up too early, and sudo's root front end reads freed memory and frees it a second time. How a 2023 memory-leak fix turned into a use-after-free.",
      fr: "Deux pointeurs vers une même closure, une commande qui raccroche trop tôt, et le front end root de sudo relit de la mémoire libérée puis la libère une seconde fois. Comment un correctif de fuite mémoire de 2023 est devenu un use-after-free.",
    },
    date: "2026-12-16",
    category: "Vulnerability Research",
    cve: ["CVE-2026-155025"],
    related: ["cve-2026-155025"],
  },
  {
    slug: "sudo-logsrvd-cve-2026-149763",
    cover: "/images/articles/sudo-logsrvd-cve-2026-149763/cover.jpg",
    title: {
      en: "CVE-2026-149763: when sudo_logsrvd loses its memory",
      fr: "CVE-2026-149763 : quand sudo_logsrvd perd la mémoire",
    },
    description: {
      en: "A session restart that leaves an empty record, a new_logline() that returns true without writing anything, and sudo's audit server goes down in two connections, no authentication needed. From the code to the fix.",
      fr: "Une reprise de session qui laisse un dossier vide, un new_logline() qui renvoie true sans rien écrire, et le serveur d'audit de sudo tombe en deux connexions, sans authentification. Du code au correctif.",
    },
    date: "2026-12-14",
    category: "Vulnerability Research",
    cve: ["CVE-2026-149763"],
    related: ["cve-2026-149763"],
  },
  {
    slug: "cve-2026-149763",
    kind: "research",
    title: {
      en: "CVE-2026-149763: NULL pointer dereference in sudo_logsrvd via RestartMessage",
      fr: "CVE-2026-149763 : déréférencement de pointeur NULL dans sudo_logsrvd via RestartMessage",
    },
    description: {
      en: "Unauthenticated remote crash of the sudo log server: a RestartMessage followed by an ExitMessage makes do_syslog_sudo() dereference NULL.",
      fr: "Crash à distance et sans authentification du serveur de logs de sudo : un RestartMessage suivi d'un ExitMessage fait déréférencer NULL à do_syslog_sudo().",
    },
    date: "2026-12-10",
    category: "CVE",
    cve: ["CVE-2026-149763"],
    advisory: {
      title: "Sudo 1.9.8 through 1.9.17p2 NULL Pointer Dereference in sudo_logsrvd via RestartMessage",
      product: "Sudo (sudo_logsrvd)",
      repo: "sudo-project/sudo",
      logo: "/images/vendors/sudo-icon.webp",
      affected: "sudo >= 1.9.8, <= 1.9.17p2",
      cwe: [{ id: "CWE-476", name: "NULL Pointer Dereference" }],
      cvss: { score: 8.7, severity: "High", vector: "CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:N/VI:N/VA:H/SC:N/SI:N/SA:N" },
      published: "2026-12-10",
      timeline: [
        { date: "2026-12-09", text: { en: "Found in an isolated lab, reported privately by email", fr: "Trouvée dans un lab isolé, signalée en privé par email" } },
        { date: "2026-12-10", text: { en: "Two fixes pushed upstream, retested on my side", fr: "Deux correctifs poussés en amont, retestés de mon côté" } },
        { date: "2026-12-10", text: { en: "CVE assigned by VulnCheck", fr: "CVE attribuée par VulnCheck" } },
      ],
      credit: "0xbbuddha, Todd C. Miller",
      description:
        "Sudo 1.9.8 through 1.9.17p2 contains a NULL pointer dereference vulnerability in sudo_logsrvd that allows unauthenticated remote attackers to crash the log server via a RestartMessage. Attackers can obtain a log_id, reconnect with a RestartMessage and ExitMessage to trigger do_syslog_sudo() NULL dereferences, dropping sessions and blocking sudo clients.",
      source: {
        label: "VulnCheck advisory",
        url: "https://www.vulncheck.com/advisories/sudo-1.9.8-through-1.9-17p2-null-pointer-dereference-in-sudo-logsrvd-via-restartmessage",
      },
      references: [
        "https://github.com/sudo-project/sudo/commit/63745aa5fbdaf808525c088ec314e5075508c1f3",
        "https://github.com/sudo-project/sudo/commit/8ca2fba5d7a6db539987452c6c8a0bca13b182db",
        "https://github.com/sudo-project/sudo/blob/v1.9.17p2/logsrvd/logsrvd_local.c#L468-L475",
        "https://github.com/sudo-project/sudo/blob/v1.9.17p2/logsrvd/logsrvd_local.c#L428-L432",
        "https://github.com/sudo-project/sudo/blob/v1.9.17p2/lib/eventlog/eventlog.c#L1013-L1016",
      ],
    },
    related: ["sudo-logsrvd-cve-2026-149763"],
  },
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
      logo: "/images/vendors/netdata-icon.webp",
      affected: "netdata <= 2.13.0",
      cwe: [{ id: "CWE-416", name: "Use After Free" }],
      cvss: { score: 6.9, severity: "Medium", vector: "CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:L/VI:N/VA:L/SC:N/SI:N/SA:N" },
      published: "2026-12-07",
      timeline: [
        { date: "2026-11-23", text: { en: "Fix merged into Netdata (PR #24897), after a private GitHub Security Advisory", fr: "Correctif mergé dans Netdata (PR #24897), après un GitHub Security Advisory privé" } },
        { date: "2026-12-07", text: { en: "VulnCheck advisory and CVE published", fr: "Advisory VulnCheck et CVE publiés" } },
      ],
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
      fr: "Un STRING libéré de trop : use-after-free non authentifié dans le moteur de requêtes de Netdata",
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
      fr: "ScoffLdr : un loader COFF / BOF à jour pour 2026",
    },
    description: {
      en: "CoffeeLdr and COFFLoader still do the job. ScoffLdr builds on them and updates what stays in memory for 2026: no RWX, SEC_IMAGE by default, ephemeral wipe and unmap, optional Nt* ops.",
      fr: "CoffeeLdr et COFFLoader font toujours le travail. ScoffLdr part de là et revoit ce qui reste en mémoire : pas de RWX, SEC_IMAGE par défaut, effacement et démappage après exécution, opérations Nt* en option.",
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
      en: "Building a real UAF-to-controlled-RIP chain against a kernel hardened with CONFIG_RANDOM_KMALLOC_CACHES: why the classic same-size spray dies, how cross-cache still gets you the physical page anyway, and what broke on my first three attempts.",
      fr: "Une vraie chaîne, d'un UAF jusqu'au contrôle de RIP, sur un noyau durci avec CONFIG_RANDOM_KMALLOC_CACHES : pourquoi le spray classique de même taille meurt, comment le cross-cache récupère quand même la page physique, et ce qui a cassé lors de mes trois premières tentatives.",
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
      en: "Five 2026 Linux LPEs (copyfail and the four dirty frag variants), plus pintheft, all ending with a write into the page cache of a readable file. One article for the shared primitive and each path, with detection and mitigations at the end.",
      fr: "Cinq LPE Linux de 2026 (copyfail et les quatre variantes dirty frag), plus pintheft, qui finissent toutes par écrire dans le page cache d'un fichier lisible. Un seul article pour la primitive commune et chaque chemin, avec la détection et les mitigations à la fin.",
    },
    date: "2026-06-01",
    category: "Technical Analysis",
  },
];

