import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { formatDate, getPublication, pick, severityClass, type Publication } from "../../data/publications";
import { useLang } from "../../i18n/lang";
import type { ReactNode } from "react";
import { GithubStars } from "./GithubStars";
import { useGithubStars } from "../../lib/useGithubStars";

/** CVE entry: score block, advisory facts, and a link to the write-up (the recap page is secondary). */
export function ResearchCard({ p }: { p: Publication }) {
  const { lang, t } = useLang();
  const a = p.advisory;
  const stars = useGithubStars(a?.repo);
  const description = pick(p.description, lang);
  const summaryUrl = `/publications/${p.slug}`;
  const article = p.related?.map(getPublication).find((r) => r && r.kind !== "research");
  const mainUrl = article ? `/publications/${article.slug}` : summaryUrl;

  return (
    <article className="grid grid-cols-[minmax(0,1fr)] gap-6 border-t border-ink py-8 md:grid-cols-[9rem_minmax(0,1fr)] md:gap-8 md:py-10">
      <div className={`flex items-end justify-between gap-4 p-4 md:aspect-square md:flex-col md:items-start ${a ? severityClass[a.cvss.severity] ?? "bg-signal text-ink" : "bg-signal text-ink"}`}>
        {a && (
          <>
            <span className="meta">CVSS 4.0</span>
            <span className="display text-6xl leading-none">{a.cvss.score.toFixed(1)}</span>
            <span className="display text-xl">{t.severity[a.cvss.severity] ?? a.cvss.severity}</span>
          </>
        )}
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <p className="meta flex flex-wrap gap-x-3 gap-y-1 text-mist">
            <time dateTime={a?.published ?? p.date}>{formatDate(a?.published ?? p.date, t.locale)}</time>
            <span aria-hidden>/</span>
            <span>{a ? a.cwe.map((c) => `${c.id} ${c.name}`).join(", ") : t.categories[p.category]}</span>
          </p>
          {a?.logo && <img src={a.logo} alt={a.product} loading="lazy" className="h-6 w-auto md:h-7" />}
        </div>
        <h3 className="display mt-4 text-[clamp(2.25rem,4.5vw,3.75rem)] break-words">
          <Link to={mainUrl} className="transition-colors duration-300 hover:text-signal-deep">
            {p.cve?.[0] ?? pick(p.title, lang).text}
          </Link>
        </h3>
        {a && (
          <p lang="en" className="mt-2 max-w-3xl text-lg leading-snug font-medium tracking-tight md:text-xl">
            {a.title}
          </p>
        )}
        <p lang={description.lang ?? undefined} className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-slate [overflow-wrap:anywhere]">
          {description.text}
        </p>
        {a && (
          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3">
            {(
              [
                [t.fields.product, a.product],
                [t.fields.affected, a.affected],
                [t.fields.credit, a.credit],
                ...(a.repo && stars !== undefined ? [[t.fields.stars, <GithubStars key="stars" repo={a.repo} stars={stars} />]] : []),
              ] as [string, ReactNode][]
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="meta text-mist">{k}</dt>
                <dd className="mt-1 font-mono text-sm">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          {article && (
            <Link
              to={`/publications/${article.slug}`}
              className="group meta inline-flex items-center gap-3 border border-ink bg-ink px-4 py-3 text-paper transition-colors duration-300 hover:border-signal hover:bg-signal hover:text-ink"
            >
              {t.research.readArticle}
              <ArrowUpRight aria-hidden strokeWidth={1.5} className="size-4 transition-transform duration-500 ease-soft group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          )}
          <Link to={summaryUrl} className="group meta inline-flex items-center gap-2 text-slate hover:text-ink">
            <span className="link-line">{t.research.summary}</span>
            <ArrowRight aria-hidden strokeWidth={1.5} className="size-3.5 transition-transform duration-500 ease-soft group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </article>
  );
}
