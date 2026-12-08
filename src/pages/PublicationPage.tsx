import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import rehypeHighlight from "rehype-highlight";
import GithubSlugger from "github-slugger";
import { ArrowLeft } from "lucide-react";
import { site } from "../config/site";
import { formatDate, getPublication, loadBody, pick } from "../data/publications";
import { useLang, type Lang } from "../i18n/lang";
import { AdvisorySummary } from "../components/publications/AdvisorySummary";
import NotFound from "./NotFound";

interface TocItem {
  id: string;
  text: string;
  depth: 2 | 3;
}

/** Same slugger as rehype-slug, applied in document order, so ids match the rendered headings. */
function extractToc(md: string): TocItem[] {
  const slugger = new GithubSlugger();
  const items: TocItem[] = [];
  let inFence = false;
  for (const line of md.split("\n")) {
    if (line.startsWith("```")) inFence = !inFence;
    const m = !inFence && /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (!m) continue;
    const text = m[2].replace(/`|\*\*?|\[([^\]]*)\]\([^)]*\)/g, "$1"); // "_" stays: rehype-slug keeps it
    const id = slugger.slug(text);
    if (m[1].length === 2 || m[1].length === 3) items.push({ id, text, depth: m[1].length as 2 | 3 });
  }
  return items;
}

const components: Components = {
  a: ({ href = "", ...props }) =>
    /^https?:/.test(href) ? (
      <a href={href} target="_blank" rel="noreferrer" {...props} />
    ) : href.startsWith("/") ? (
      <Link to={href} {...props} />
    ) : (
      <a href={href} {...props} />
    ),
  img: (props) => <img loading="lazy" decoding="async" {...props} />,
  pre: (props) => <pre tabIndex={0} {...props} />, // scrollable code must be keyboard-reachable
};

function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);
  return active;
}

export default function PublicationPage() {
  const { slug = "" } = useParams();
  const pub = getPublication(slug);
  const { lang, t } = useLang();
  const [loaded, setLoaded] = useState<{ key: string; body: string; lang: Lang | null }>();
  const fresh = loaded?.key === `${slug}:${lang}`;
  const body = fresh ? loaded.body : null; // null while loading
  const bodyLang = fresh ? loaded.lang : null;
  const title = pub ? pick(pub.title, lang) : null;

  useEffect(() => {
    let live = true;
    loadBody(slug, lang).then((b) => live && setLoaded({ key: `${slug}:${lang}`, body: b?.body ?? "", lang: b?.lang ?? null }));
    return () => {
      live = false;
    };
  }, [slug, lang]);

  const titleText = title?.text;
  useEffect(() => {
    if (titleText) document.title = `${titleText} · Lorna Research`;
  }, [titleText]);

  const toc = useMemo(() => (body ? extractToc(body) : []), [body]);
  const ids = useMemo(() => toc.map((t) => t.id), [toc]);
  const active = useActiveHeading(ids);

  if (!pub) return <NotFound />;
  if (pub.kind === "research") return <AdvisorySummary pub={pub} />;

  // A CVE links to its recap page when one exists among the related entries.
  const advisorySlug = pub.related?.find((s) => getPublication(s)?.kind === "research");
  const cveValue = pub.cve?.join(", ");

  const facts: [string, ReactNode][] = [
    [t.fields.author, site.author],
    [t.fields.published, formatDate(pub.date, t.locale)],
    [t.fields.category, t.categories[pub.category]],
    ...(cveValue
      ? [[t.fields.cve, advisorySlug ? <Link to={`/publications/${advisorySlug}`} className="underline underline-offset-2">{cveValue}</Link> : cveValue] as [string, ReactNode]]
      : []),
    ...(pub.disclosureStatus ? [[t.fields.disclosure, pick(pub.disclosureStatus, lang).text] as [string, ReactNode]] : []),
  ];

  const tocList = (
    <ol className="space-y-2.5 text-[0.8125rem]">
      {toc.map((item, i) => (
        <li key={item.id} className={`flex gap-3 ${item.depth === 3 ? "pl-4" : ""}`}>
          <span aria-hidden className={`font-mono text-[0.7rem] leading-5 ${active === item.id ? "text-signal-deep" : "text-haze"}`}>
            {i.toString(16).padStart(2, "0")}
          </span>
          <a
            href={`#${item.id}`}
            aria-current={active === item.id ? "location" : undefined}
            className={`transition-colors duration-300 hover:text-ink ${active === item.id ? "text-ink" : "text-mist"}`}
          >
            {item.text}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <article lang={bodyLang ?? title?.lang ?? undefined} className="px-6 pt-32 pb-28 md:px-10 md:pt-44">
      <header className="mx-auto max-w-[1100px]">
        <Link to="/publications" className="meta group inline-flex items-center gap-2 text-mist hover:text-ink">
          <ArrowLeft aria-hidden strokeWidth={1.25} className="size-3.5 transition-transform duration-500 group-hover:-translate-x-1" />
          {t.nav.publications}
        </Link>
        <h1 className="display mt-10 max-w-5xl text-[3rem] leading-[0.9] break-words md:text-[5.5rem]">{title?.text}</h1>
        <p className="mt-8 max-w-2xl text-xl leading-snug font-medium tracking-tight break-words md:text-2xl">{pick(pub.description, lang).text}</p>

        <dl className="mt-12 grid grid-cols-2 gap-x-8 gap-y-6 border-y border-ink py-6 md:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="meta text-mist">{k}</dt>
              <dd className={`mt-1.5 text-sm ${k === t.fields.cve ? "inline-block bg-signal px-1.5 font-mono" : ""}`}>{v}</dd>
            </div>
          ))}
        </dl>
        {pub.placeholder && (
          <p className="meta mt-6 border-l border-ink pl-3 text-slate">
            {t.placeholderNotice}
          </p>
        )}
        {bodyLang && bodyLang !== lang && (
          <p lang={lang} className="meta mt-6 border-l-2 border-signal pl-3 text-slate">
            {t.article.onlyIn(t.langNames[bodyLang])}
          </p>
        )}
      </header>

      <div className="mx-auto mt-16 grid max-w-[1100px] gap-12 lg:grid-cols-[13rem_minmax(0,42rem)] lg:gap-20">
        {toc.length > 0 && (
          <>
            <details className="border-y border-ink py-4 lg:hidden">
              <summary className="meta cursor-pointer text-slate">{t.article.contents}</summary>
              <nav aria-label={t.article.tocMobile} className="mt-4">
                {tocList}
              </nav>
            </details>
            <nav aria-label={t.article.toc} className="hidden lg:block">
              <div className="sticky top-24 border-t border-ink pt-3">
                <p className="meta mb-5 text-mist">{t.article.contents}</p>
                {tocList}
              </div>
            </nav>
          </>
        )}
        <div className={`prose min-w-0 ${toc.length ? "" : "lg:col-start-2"}`}>
          {body === null ? (
            <p className="text-mist">{t.article.loading}</p>
          ) : body ? (
            <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug, rehypeHighlight]} components={components}>
              {body}
            </Markdown>
          ) : (
            <p className="text-slate">{t.article.unpublished}</p>
          )}
        </div>
      </div>
    </article>
  );
}
