/**
 * Site-wide settings. Contact channels and social links are left empty on purpose:
 * fill in real values and they appear in the Contact section and footer automatically.
 */
export const site = {
  name: "Lorna Research",
  url: "https://lornaresearch.github.io", // public origin, used for absolute links in page metadata
  author: "0xbbuddha",
  authorUrl: "https://github.com/0xbbuddha",
  contact: {
    email: "0xdeadbeef@0xbbuddha.fr",
    pgpKeyUrl: "/pgp.asc", // public key, served from public/pgp.asc
    pgpFingerprint: "3D65 9B69 9DC6 6923 91FC  9EB5 3665 D85D 5DFA 9B1C",
  },
  social: [] as { label: string; href: string }[], // e.g. [{ label: "GitHub", href: "https://github.com/..." }]
};
