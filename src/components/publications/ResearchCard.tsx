import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { formatDate, getPublication, pick, type Publication } from "../../data/publications";
import { useLang } from "../../i18n/lang";
import type { ReactNode } from "react";
import { GithubStars } from "./GithubStars";
import { useGithubStars } from "../../lib/useGithubStars";

/** Research entry: a CVE (score block) or any other finding (category block), with links to its summary and write-up. */
export function ResearchCard({ p }: { p: Publication }) {
  const { lang, t } = useLang();
  const a = p.advisory;
  const stars = useGithubStars(a?.repo);
  const title = pick(p.title, lang);
  const description = pick(p.description, lang);
  const summaryUrl = `/publications/${p.slug}`;
  const article = p.related?.map(getPublication).find((r) => r && r.kind !== "research");

  return (
    <article className="grid grid-cols-[minmax(0,1fr)] gap-6 border-t border-ink py-8 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8 md:py-10">
      <div className="flex items-end justify-between gap-4 bg-signal p-4 text-ink md:aspect-square md:flex-col md:items-start">
        {a ? (
          <>
            <span className="meta">CVSS 4.0</span>
            <span className="display text-7xl leading-none">{a.cvss.score.toFixed(1)}</span>
            <span className="display text-2xl">{t.severity[a.cvss.severity] ?? a.cvss.severity}</span>
          </>
        ) : (
          <>
            <span className="meta">{t.research.title}</span>
            <span className="display min-w-0 text-3xl break-words">{t.categories[p.category]}</span>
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
        <h3 className="display mt-4 text-[clamp(2.75rem,7vw,6.5rem)] break-words">
          <Link to={summaryUrl} lang={a ? undefined : (title.lang ?? undefined)} className="transition-colors duration-300 hover:text-signal-deep">
            {a ? p.cve?.[0] : title.text}
          </Link>
        </h3>
        {a && (
          <p lang="en" className="mt-3 max-w-3xl text-xl leading-snug font-medium tracking-tight md:text-2xl">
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

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to={summaryUrl}
            className="group meta inline-flex items-center gap-3 border border-ink px-4 py-3 transition-colors duration-300 hover:bg-ink hover:text-paper"
          >
            {t.research.summary}
            <ArrowRight aria-hidden strokeWidth={1.5} className="size-4 transition-transform duration-500 ease-soft group-hover:translate-x-1" />
          </Link>
          {article && (
            <Link
              to={`/publications/${article.slug}`}
              className="group meta inline-flex items-center gap-3 border border-ink bg-ink px-4 py-3 text-paper transition-colors duration-300 hover:border-signal hover:bg-signal hover:text-ink"
            >
              {t.research.readArticle}
              <ArrowUpRight aria-hidden strokeWidth={1.5} className="size-4 transition-transform duration-500 ease-soft group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
