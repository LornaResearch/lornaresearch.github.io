/**
 * Site-wide settings. Contact channels and social links are left empty on purpose:
 * fill in real values and they appear in the Contact section and footer automatically.
 */
export const site = {
  name: "Lorna Research",
  url: "https://lornaresearch.github.io", // public origin, used for absolute links in page metadata
  author: "0xbbuddha",
  contact: {
    email: "0xdeadbeef@0xbbuddha.fr",
    pgpKeyUrl: "", // URL to a public PGP key for encrypted disclosure
    pgpFingerprint: "",
  },
  social: [] as { label: string; href: string }[], // e.g. [{ label: "GitHub", href: "https://github.com/..." }]
};
