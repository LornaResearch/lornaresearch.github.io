// Writes one static HTML entry per route after `vite build`, each with its own title, description
// and Open Graph tags, so search engines and link previews see the right page. React still renders
// the content in the browser. Also writes 404.html, GitHub Pages' fallback for any other path.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "vite";

const META_LANG = "en"; // language of the metadata crawlers see

const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { publications, pick } = await vite.ssrLoadModule("/src/data/publications.ts");
const { site } = await vite.ssrLoadModule("/src/config/site.ts");
await vite.close();

const template = await readFile("dist/index.html", "utf8");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function render({ path, title, description, type = "website", extra = "" }) {
  const url = site.url + path;
  const swaps = [
    [/<title>.*?<\/title>/, `<title>${esc(title)}</title>`],
    [/(<meta name="description" content=")[^"]*/, `$1${esc(description)}`],
    [/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`],
    [/(<meta property="og:description" content=")[^"]*/, `$1${esc(description)}`],
    [/(<meta property="og:type" content=")[^"]*/, `$1${type}`],
    [/(<meta property="og:url" content=")[^"]*/, `$1${url}`],
    [/(<link rel="canonical" href=")[^"]*/, `$1${url}`],
  ];
  let html = template;
  for (const [re, to] of swaps) {
    if (!re.test(html)) throw new Error(`prerender: ${re} not found in dist/index.html`);
    html = html.replace(re, to);
  }
  return html.replace("</head>", `${extra}</head>`);
}

async function write(path, html) {
  const dir = `dist${path}`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}index.html`, html);
}

await write("/publications/", render({
  path: "/publications/",
  title: "Publications · Lorna Research",
  description: "Every write-up on Lorna Research, newest first: Linux kernel exploitation, reverse engineering, Bluetooth, and the Netdata and sudo CVEs.",
}));

for (const p of publications) {
  const path = `/publications/${p.slug}/`;
  const title = `${pick(p.title, META_LANG).text} · Lorna Research`;
  const meta = `    <meta property="article:published_time" content="${p.date}" />\n    <meta property="article:author" content="${esc(site.author)}" />\n`;
  await write(path, render({ path, title, description: pick(p.description, META_LANG).text, type: "article", extra: meta }));
}

await writeFile("dist/404.html", template);

// Sitemap and robots.txt, so search engines find every page.
const latest = publications.map((p) => p.date).sort().at(-1);
const urls = [
  { path: "/", lastmod: latest },
  { path: "/publications/", lastmod: latest },
  ...publications.map((p) => ({ path: `/publications/${p.slug}/`, lastmod: p.date })),
];
await writeFile(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${site.url}${u.path}</loc><lastmod>${u.lastmod}</lastmod></url>`)
    .join("\n")}\n</urlset>\n`,
);
await writeFile("dist/robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);

console.log(`prerender: ${publications.length + 1} pages, 404.html, sitemap.xml (${urls.length} URLs), robots.txt`);
