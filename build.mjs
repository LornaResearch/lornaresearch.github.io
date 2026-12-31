// Builds the whole site into dist/: plain HTML pages, one per language, no client JS.
// English lives at /, French at /fr/. Run with `npm run build`.
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { Marked } from "marked";
import hljs from "highlight.js";
import { publications } from "./data/publications.ts";
import { site, t } from "./strings.mjs";

const LANGS = ["en", "fr"];
const OUT = "dist";
// Changes whenever style.css changes, so browsers never pair a new page with a cached old stylesheet.
const cssVersion = createHash("sha256").update(await readFile("static/style.css")).digest("hex").slice(0, 10);

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pick = (v, lang) => (typeof v === "string" ? v : v[lang] ?? v.en ?? v.fr);
const prefix = (lang) => (lang === "en" ? "" : `/${lang}`);
const pubUrl = (p, lang) => `${prefix(lang)}/publications/${p.slug}/`;
const date = (iso, lang, month = "long") =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(t[lang].locale, { day: "numeric", month, year: "numeric", timeZone: "UTC" });

const sorted = [...publications].sort((a, b) => b.date.localeCompare(a.date));
const cves = sorted.filter((p) => p.kind === "research");
const articles = sorted.filter((p) => p.kind !== "research");
const bySlug = new Map(publications.map((p) => [p.slug, p]));

// Markdown with GitHub-style heading anchors (ids deduped per article) and code highlighted at build
// time. Returns the HTML and the list of h2 headings for the table of contents.
function renderMarkdown(src) {
  const seen = new Map();
  const toc = [];
  const slug = (text) => {
    const base = text.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s+/g, "-");
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n ? `${base}-${n}` : base;
  };
  const md = new Marked({ gfm: true });
  md.use({
    renderer: {
      heading({ tokens, depth, text }) {
        const id = slug(text);
        const inner = this.parser.parseInline(tokens);
        if (depth === 2) toc.push({ id, html: inner });
        return `<h${depth} id="${id}"><a href="#${id}">${inner}</a></h${depth}>\n`;
      },
      code({ text, lang }) {
        const l = (lang ?? "").split(/\s/)[0];
        if (l && l !== "text" && hljs.getLanguage(l)) {
          return `<pre><code class="hljs language-${l}">${hljs.highlight(text, { language: l }).value}</code></pre>\n`;
        }
        return `<pre><code>${esc(text)}</code></pre>\n`;
      },
      image({ href, title, text }) {
        return `<img src="${esc(href)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ""} loading="lazy">`;
      },
    },
  });
  return { html: md.parse(src), toc };
}

function body(slug, lang) {
  for (const l of [lang, ...LANGS.filter((x) => x !== lang)]) {
    const f = `content/${slug}.${l}.md`;
    if (existsSync(f)) return readFile(f, "utf8").then((src) => ({ ...renderMarkdown(src), lang: l }));
  }
  return null;
}

function page({ lang, path, title, description, main, type = "website", image = `${site.url}/og-image.jpg` }) {
  const s = t[lang];
  const other = lang === "en" ? "fr" : "en";
  const otherPath = prefix(other) + path.slice(prefix(lang).length);
  const fullTitle = title ? `${title} · ${site.name}` : site.name;
  const home = `${prefix(lang)}/`;
  return `<!doctype html>
<html lang="${lang}" class="theme-dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${site.url}${path}">
<link rel="alternate" hreflang="${other}" href="${site.url}${otherPath}">
<link rel="alternate" type="application/rss+xml" title="${site.name}" href="${home}feed.xml">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${site.name}">
<meta property="og:title" content="${esc(title || site.name)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${site.url}${path}">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title || site.name)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${image}">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/style.css?v=${cssVersion}">
<script>/* before first paint, so the page never flashes the wrong palette; dark unless the visitor picked light */
document.documentElement.className = "theme-" + (localStorage.theme || "dark");
</script>
</head>
<body>
<header class="top">
  <nav>
    <a href="${home}#articles">${s.nav.articles}</a>
    <a href="${home}#cves">${s.nav.cves}</a>
    <a href="${home}setup/">Setup</a>
  </nav>
  <a class="mark" href="${home}"><img src="/images/lorna-logo-160.webp" alt="Lorna Research" width="56" height="56"></a>
  <nav>
    <a href="${home}story/">${s.nav.story}</a>
    <a href="${home}#about">${s.nav.about}</a>
    <a href="${otherPath}" hreflang="${other}" lang="${other}">${t[other].other === "English" ? "FR" : "EN"}</a>
    <button class="theme" type="button" aria-label="${s.themeToggle}" title="${s.themeToggle}">◐</button>
  </nav>
</header>
<main>
${main}
</main>
<footer>
  <p>${site.name}, ${s.by} <a href="${site.authorUrl}">${site.author}</a> · <a href="${site.homeUrl}">0xbbuddha.fr</a> · <a href="${home}feed.xml">${s.feed}</a> · <a href="${otherPath}" hreflang="${other}">${s.other}</a></p>
</footer>
<script>
document.querySelector(".theme").onclick = () => {
  const next = document.documentElement.classList.contains("theme-dark") ? "light" : "dark";
  document.documentElement.className = "theme-" + next;
  localStorage.theme = next;
};
</script>
</body>
</html>
`;
}

// Home sections as terminal windows, the way 0xbbuddha.fr shows them.
const term = (cmd, body, cls = "") => `<div class="term ${cls}">
<p class="term-bar"><span aria-hidden="true">● ● ●</span> bash - ${cmd}</p>
<div class="term-body">
<p class="term-cmd">$ ${cmd}</p>
${body}
<p class="term-cursor" aria-hidden="true">█</p>
</div>
</div>`;

// Small vendor icon in front of a product name; decorative, the name follows it.
const vendorLogo = (a) => (a.logo ? `<img class="vendor" src="${a.logo}" alt="" width="20" height="20">` : "");

const cveTerm = (items, lang) => term("cat /etc/cves.conf", `<ul>
${items.map((p) => {
  const a = p.advisory;
  return `<li><a href="${pubUrl(p, lang)}"># ${esc(p.cve?.[0] ?? p.slug)}</a> <span class="term-dim">::</span> ${vendorLogo(a)}${esc(a.product)} <time datetime="${p.date}">${p.date}</time> <span class="sev sev-${a.cvss.severity.toLowerCase()}">${esc(a.cvss.severity.toLowerCase())} · ${a.cvss.score}</span></li>`;
}).join("\n")}
</ul>`, "term-cves");

const articleTerm = (items, lang) => term("ls -t ~/articles", `<ul>
${items.map((p) => `<li><time datetime="${p.date}">${p.date}</time> <a href="${pubUrl(p, lang)}">${esc(pick(p.title, lang))}</a>
<p class="term-dim">${esc(pick(p.description, lang))}</p></li>`).join("\n")}
</ul>`, "term-articles");

const entry = (p, lang) => `<li>
  <time datetime="${p.date}">${date(p.date, lang, "short")}</time>
  <div><a href="${pubUrl(p, lang)}">${esc(pick(p.title, lang))}</a>
  <p>${esc(pick(p.description, lang))}</p></div>
</li>`;

function home(lang) {
  const s = t[lang];
  const mail = `<a href="mailto:${site.email}">${site.email}</a>`;
  const main = `<section class="hero">
  <h1>Lorna Research</h1>
  <p class="lede">${s.intro}</p>
</section>
<section class="plate">
  <div class="pic">
${["light", "dark"].map((m) => `    <picture class="for-${m}">
      <source media="(max-width: 40rem)" srcset="/images/lorna-plate-${m}-sm.webp">
      <img src="/images/lorna-plate-${m}.webp" width="1600" height="900" alt="${esc(s.heroAlt)}">
    </picture>`).join("\n")}
  </div>
  <p>${s.plateLine}</p>
</section>

<p class="eyebrow">${articles.length} ${s.eyebrowArticles}</p>
<h2 id="articles">${s.articles}</h2>
${articleTerm(articles, lang)}

<p class="eyebrow">${cves.length} ${s.eyebrowCves}</p>
<h2 id="cves">${s.cves}</h2>
${cveTerm(cves, lang)}


<p class="eyebrow">whoami</p>
<h2 id="about">${s.about}</h2>
${term("whoami", `${s.aboutText.map((x) => `<p>${x}</p>`).join("\n")}
<p>${s.contactText(mail)}</p>
<p class="term-dim">${site.pgpFingerprint}</p>`, "term-prose")}
<p><a href="${prefix(lang)}/publications/">${s.archive}</a></p>`;
  return page({ lang, path: `${prefix(lang)}/`, description: s.description, main });
}

function archive(lang) {
  const s = t[lang];
  const years = Map.groupBy(sorted, (p) => p.date.slice(0, 4));
  const main = `<h1>${s.archive}</h1>
<p>${s.archiveIntro}</p>
${[...years].map(([y, items]) => `<h2>${y}</h2>\n<ul class="entries">\n${items.map((p) => entry(p, lang)).join("\n")}\n</ul>`).join("\n")}`;
  return page({ lang, path: `${prefix(lang)}/publications/`, title: s.archive, description: s.archiveIntro, main });
}

const related = (p, lang, label) =>
  (p.related ?? [])
    .map((slug) => bySlug.get(slug))
    .filter(Boolean)
    .map((r) => `<p class="related">${label}${lang === "fr" ? " :" : ":"} <a href="${pubUrl(r, lang)}">${esc(pick(r.title, lang))}</a></p>`)
    .join("\n");

async function article(p, lang) {
  const s = t[lang];
  const b = await body(p.slug, lang);
  const toc = b && b.toc.length >= 5
    ? `<nav class="toc" aria-label="${s.toc}"><p>${s.toc}</p><ol>\n${b.toc.map((h) => `<li><a href="#${h.id}">${h.html}</a></li>`).join("\n")}\n</ol></nav>`
    : "";
  const main = `<article class="post">
${p.cover ? `<img class="cover" src="${p.cover.replace(/\.jpg$/, ".webp")}" alt="" width="736" height="315" fetchpriority="high">` : ""}
<header class="post-head">
<p class="eyebrow">${s.categories[p.category]}</p>
<h1>${esc(pick(p.title, lang))}</h1>
<p class="byline">${s.by} <a href="${site.authorUrl}">${site.author}</a>, <time datetime="${p.date}">${date(p.date, lang)}</time> · ${s.categories[p.category]}</p>
${related(p, lang, s.advisoryOf)}
</header>
${b && b.lang !== lang ? `<p class="note">${s.onlyIn}</p>` : ""}
${toc}
${b ? `<div class="prose"${b.lang !== lang ? ` lang="${b.lang}"` : ""}>\n${b.html}</div>` : `<p>${esc(pick(p.description, lang))}</p>`}
</article>
<p><a href="${prefix(lang)}/">${s.back}</a></p>`;
  const image = p.cover ? `${site.url}${p.cover}` : undefined;
  return page({ lang, path: pubUrl(p, lang), title: pick(p.title, lang), description: pick(p.description, lang), main, type: "article", image });
}

function advisory(p, lang) {
  const s = t[lang];
  const a = p.advisory;
  const f = s.fields;
  const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  const main = `<article class="post">
<header class="post-head">
<p class="eyebrow">${esc(p.cve?.[0] ?? "")} · CVSS ${a.cvss.score}</p>
<h1>${esc(pick(p.title, lang))}</h1>
<p class="byline">${s.advisoryOf} · <time datetime="${p.date}">${date(p.date, lang)}</time></p>
${related(p, lang, s.writeup)}
</header>
<p>${esc(pick(p.description, lang))}</p>
<dl class="advisory">
${row(f.product, `${vendorLogo(a)}${esc(a.product)}`)}
${row(f.affected, `<code>${esc(a.affected)}</code>`)}
${row(f.weakness, a.cwe.map((c) => `<a href="https://cwe.mitre.org/data/definitions/${c.id.replace("CWE-", "")}.html">${c.id}</a> ${esc(c.name)}`).join("<br>"))}
${row(f.cvss, `<span class="sev sev-${a.cvss.severity.toLowerCase()}">${a.cvss.score}</span> ${esc(a.cvss.severity)}`)}
${row(f.vector, `<code>${esc(a.cvss.vector)}</code>`)}
${row(f.published, `<time datetime="${a.published}">${date(a.published, lang)}</time>`)}
${row(f.credit, esc(a.credit))}
${row(f.source, `<a href="${esc(a.source.url)}">${esc(a.source.label)}</a>`)}
</dl>
${a.timeline?.length ? `<h2>${s.timeline}</h2>\n<ol class="timeline">\n${a.timeline.map((e) => `<li><time datetime="${e.date}">${date(e.date, lang)}</time> ${esc(pick(e.text, lang))}</li>`).join("\n")}\n</ol>` : ""}
<h2>${s.officialText}</h2>
<blockquote lang="en"><p>${esc(a.description)}</p></blockquote>
<h2>${f.references}</h2>
<ul class="refs">
${a.references.map((r) => `<li><a href="${esc(r)}">${esc(r.replace("https://", ""))}</a></li>`).join("\n")}
</ul>
</article>
<p><a href="${prefix(lang)}/">${s.back}</a></p>`;
  return page({ lang, path: pubUrl(p, lang), title: pick(p.title, lang), description: pick(p.description, lang), main, type: "article" });
}

// A page made of markdown sections, each shown in its own terminal window, like the home page.
async function sectionPage(name, lang, title, description) {
  const b = await body(name, lang);
  const main = `<article class="post">
<header class="post-head"><p class="eyebrow">~/${name}</p><h1>${title}</h1></header>
${b.html.split(/(?=<h2 )/).map((part, i) => {
  if (i === 0) return `<div class="prose">\n${part}</div>`;
  const [, id, h2, rest] = part.match(/^(?:<h2 id="([^"]+)">)([\s\S]*?<\/h2>)([\s\S]*)$/);
  return `<h2 id="${id}">${h2}\n${term(`cat ~/${name}/${id}`, rest.trim(), "term-prose")}`;
}).join("\n")}
</article>`;
  return page({ lang, path: `${prefix(lang)}/${name}/`, title, description, main });
}

const rss = (lang) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
<title>${site.name}</title>
<link>${site.url}${prefix(lang)}/</link>
<description>${esc(t[lang].description)}</description>
<language>${lang}</language>
${sorted
  .map(
    (p) => `<item>
<title>${esc(pick(p.title, lang))}</title>
<link>${site.url}${pubUrl(p, lang)}</link>
<guid>${site.url}${pubUrl(p, lang)}</guid>
<pubDate>${new Date(`${p.date}T00:00:00Z`).toUTCString()}</pubDate>
<description>${esc(pick(p.description, lang))}</description>
</item>`,
  )
  .join("\n")}
</channel>
</rss>
`;

async function write(path, html) {
  const file = path.endsWith("/") ? `${OUT}${path}index.html` : `${OUT}${path}`;
  await mkdir(file.slice(0, file.lastIndexOf("/")), { recursive: true });
  await writeFile(file, html);
}

await rm(OUT, { recursive: true, force: true });
await cp("static", OUT, { recursive: true });
const urls = [];
for (const lang of LANGS) {
  const p0 = prefix(lang);
  await write(`${p0}/`, home(lang));
  await write(`${p0}/publications/`, archive(lang));
  await write(`${p0}/feed.xml`, rss(lang));
  await write(`${p0}/setup/`, await sectionPage("setup", lang, "Setup", t[lang].setupDescription));
  await write(`${p0}/story/`, await sectionPage("story", lang, t[lang].nav.story, t[lang].storyDescription));
  urls.push(`${p0}/`, `${p0}/publications/`, `${p0}/setup/`, `${p0}/story/`);
  for (const p of publications) {
    await write(pubUrl(p, lang), p.kind === "research" ? advisory(p, lang) : await article(p, lang));
    urls.push(pubUrl(p, lang));
  }
}
await write("/404.html", page({ lang: "en", path: "/404.html", title: "404", description: t.en.notFound, main: `<h1>404</h1>\n<p>${t.en.notFound} <a href="/">${t.en.back}</a>.</p>` }));
await write("/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${site.url}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
await write("/robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
console.log(`built ${urls.length} pages into ${OUT}/`);
