import type { ReactNode } from "react";
import { GithubStars } from "./GithubStars";
import { useGithubStars } from "../../lib/useGithubStars";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { formatDate, getPublication, pick, type Publication, type Advisory } from "../../data/publications";
import { site } from "../../config/site";
import { useLang } from "../../i18n/lang";
import { parseCvss4 } from "../../lib/cvss";
import { PublicationRow } from "./PublicationRow";

const cweUrl = (id: string) => `https://cwe.mitre.org/data/definitions/${id.replace("CWE-", "")}.html`;

/** Summary page for a research entry: the CVE recap when it has advisory data, otherwise a plain summary. */
export function AdvisorySummary({ pub }: { pub: Publication }) {
  return pub.advisory ? <CveSummary pub={pub} advisory={pub.advisory} /> : <FindingSummary pub={pub} />;
}

function RelatedWriteups({ pub }: { pub: Publication }) {
  const { t } = useLang();
  const related = (pub.related ?? []).map(getPublication).filter((p): p is Publication => !!p && p.kind !== "research");
  if (!related.length) return null;
  return (
    <section aria-labelledby="writeup-title" className="mt-20">
      <h2 id="writeup-title" className="meta mb-4">
        {t.advisory.writeup}
      </h2>
      {related.map((r) => (
        <PublicationRow key={r.slug} p={r} />
      ))}
      <div className="border-t border-ink" />
    </section>
  );
}

function FindingSummary({ pub }: { pub: Publication }) {
  const { lang, t } = useLang();
  const title = pick(pub.title, lang);
  const facts: [string, ReactNode][] = [
    [t.fields.published, formatDate(pub.date, t.locale)],
    [t.fields.category, t.categories[pub.category]],
    [t.fields.author, site.author],
    ...(pub.disclosureStatus ? [[t.fields.disclosure, pick(pub.disclosureStatus, lang).text] as [string, ReactNode]] : []),
  ];
  return (
    <article lang={title.lang ?? undefined} className="px-6 pt-28 pb-28 md:px-11 md:pt-32">
      <div className="mx-auto max-w-[1560px]">
        <Link to="/#research" className="meta group inline-flex items-center gap-2 text-mist hover:text-ink">
          <ArrowLeft aria-hidden strokeWidth={1.25} className="size-3.5 transition-transform duration-500 group-hover:-translate-x-1" />
          {t.nav.research}
        </Link>
        <header className="mt-10 border-t-2 border-ink pt-4">
          <p className="meta">
            <span className="normal-case text-signal-deep">0x02</span> / {t.research.title}
          </p>
          <h1 className="display mt-6 max-w-6xl text-[clamp(3rem,8vw,7.5rem)] break-words">{title.text}</h1>
          <p className="mt-6 max-w-3xl text-xl leading-snug font-medium tracking-tight break-words md:text-2xl">{pick(pub.description, lang).text}</p>
        </header>
        <dl className="mt-14 grid gap-x-8 border-t border-ink sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k} className="border-b border-ink/20 py-4">
              <dt className="meta text-mist">{k}</dt>
              <dd className="mt-1.5 text-lg leading-snug">{v}</dd>
            </div>
          ))}
        </dl>
        {pub.keyPoints && (
          <section aria-labelledby="keypoints-title" className="mt-20">
            <h2 id="keypoints-title" className="meta mb-4">
              {t.research.keyPoints}
            </h2>
            <ol className="border-t border-ink">
              {pub.keyPoints.map((k, i) => {
                const point = pick(k, lang);
                return (
                  <li key={i} className="grid grid-cols-[3.5rem_1fr] gap-4 border-b border-ink/20 py-5 md:grid-cols-[5rem_1fr]">
                    <span className="meta normal-case pt-1 text-signal-deep">0x{(i + 1).toString(16).padStart(2, "0")}</span>
                    <p lang={point.lang ?? undefined} className="max-w-3xl min-w-0 text-lg leading-snug break-words">{point.text}</p>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
        <RelatedWriteups pub={pub} />
      </div>
    </article>
  );
}

function CveSummary({ pub, advisory: a }: { pub: Publication; advisory: Advisory }) {
  const { lang, t } = useLang();
  const stars = useGithubStars(a.repo);
  const severity = t.severity[a.cvss.severity] ?? a.cvss.severity;
  const metrics = parseCvss4(a.cvss.vector);
  const groups = [...new Set(metrics.map((m) => m.group))];
  const cve = pub.cve?.[0] ?? pick(pub.title, lang).text;

  const facts: [string, ReactNode][] = [
    [t.fields.product, a.product],
    [t.fields.affected, <span key="affected" className="font-mono">{a.affected}</span>],
    [
      t.fields.weakness,
      a.cwe.map((c) => (
        <a key={c.id} href={cweUrl(c.id)} target="_blank" rel="noreferrer" className="link-line block">
          {c.id} {c.name}
        </a>
      )),
    ],
    [t.fields.published, formatDate(a.published, t.locale)],
    [t.fields.credit, a.credit],
    ...(a.repo && stars !== undefined ? [[t.fields.stars, <GithubStars key="stars" repo={a.repo} stars={stars} />] as [string, ReactNode]] : []),
    ...(pub.disclosureStatus ? [[t.fields.disclosure, pick(pub.disclosureStatus, lang).text] as [string, ReactNode]] : []),
  ];

  return (
    <article className="px-6 pt-28 pb-28 md:px-11 md:pt-32">
      <div className="mx-auto max-w-[1560px]">
        <Link to="/#cve" className="meta group inline-flex items-center gap-2 text-mist hover:text-ink">
          <ArrowLeft aria-hidden strokeWidth={1.25} className="size-3.5 transition-transform duration-500 group-hover:-translate-x-1" />
          {t.nav.cve}
        </Link>

        <header className="mt-10 border-t-2 border-ink pt-4">
          <p className="meta flex justify-between gap-4">
            <span>
              <span className="normal-case text-signal-deep">0x01</span> / {t.advisory.crumb}
            </span>
            <span>{t.advisory.severity(severity)}</span>
          </p>
          {a.logo && <img src={a.logo} alt={a.product} className="mt-8 h-8 w-auto md:h-10" />}
          <h1 className="display mt-6 text-[clamp(3rem,11vw,11rem)] break-words">{cve}</h1>
          <p lang="en" className="mt-6 max-w-3xl text-xl leading-snug font-medium tracking-tight md:text-2xl">
            {a.title}
          </p>
        </header>

        <div className="mt-14 grid gap-5 lg:grid-cols-12">
          <div className="flex flex-col justify-between bg-signal p-6 text-ink lg:col-span-4">
            <p className="meta">{t.advisory.baseScore}</p>
            <p className="display mt-10 text-[8rem] leading-none md:text-[10rem]">{a.cvss.score.toFixed(1)}</p>
            <p className="display text-4xl">{severity}</p>
          </div>
          <dl className="grid content-start gap-x-8 border-t border-ink sm:grid-cols-2 lg:col-span-8">
            {facts.map(([k, v]) => (
              <div key={k} className="border-b border-ink/20 py-4">
                <dt className="meta text-mist">{k}</dt>
                <dd className="mt-1.5 text-lg leading-snug">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <section aria-labelledby="vector-title" className="mt-20">
          <div className="flex flex-col gap-2 border-t-2 border-ink pt-4 md:flex-row md:items-baseline md:justify-between">
            <h2 id="vector-title" className="display text-4xl md:text-5xl">
              {t.advisory.vector}
            </h2>
            <code className="font-mono text-xs break-all text-slate md:text-sm">{a.cvss.vector}</code>
          </div>
          <div className="mt-8 grid gap-10 md:grid-cols-3 md:gap-5">
            {groups.map((g) => (
              <div key={g}>
                <p className="meta border-b border-ink pb-2">{t.cvss.groups[g] ?? g}</p>
                <ul>
                  {metrics
                    .filter((m) => m.group === g)
                    .map((m) => (
                      <li key={m.key} className="flex items-baseline justify-between gap-4 border-b border-ink/15 py-2.5 text-[0.9375rem]">
                        <span className="text-slate">
                          {t.cvss.metrics[m.key] ?? m.label} <span className="font-mono text-xs text-mist">{m.key}</span>
                        </span>
                        <span className={m.code === "N" && m.group !== "Exploitability" ? "text-mist" : "font-semibold"}>
                          {t.cvss.values[m.value] ?? m.value}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="desc-title" className="mt-20 grid gap-6 border-t-2 border-ink pt-4 lg:grid-cols-12 lg:gap-5">
          <h2 id="desc-title" className="display text-4xl md:text-5xl lg:col-span-4">
            {t.advisory.description}
          </h2>
          <figure className="lg:col-span-8">
            <blockquote lang="en" className="text-xl leading-snug font-medium tracking-tight md:text-2xl">{a.description}</blockquote>
            <figcaption className="meta mt-4 text-mist">
              {t.advisory.source}{" "}
              <a href={a.source.url} target="_blank" rel="noreferrer" className="link-line text-ink">
                {a.source.label}
              </a>
              {t.advisory.officialLang && <span>, {t.advisory.officialLang}</span>}
            </figcaption>
          </figure>
        </section>

        <RelatedWriteups pub={pub} />

        <section aria-labelledby="refs-title" className="mt-20 grid gap-6 border-t-2 border-ink pt-4 lg:grid-cols-12 lg:gap-5">
          <h2 id="refs-title" className="display text-4xl md:text-5xl lg:col-span-4">
            {t.advisory.references}
          </h2>
          <ol className="lg:col-span-8">
            {[a.source.url, ...a.references].map((url, i) => (
              <li key={url} className="border-b border-ink/15">
                <a href={url} target="_blank" rel="noreferrer" className="group flex items-baseline gap-4 py-3 font-mono text-xs break-all md:text-sm">
                  <span className="text-mist">{i.toString(16).padStart(2, "0")}</span>
                  <span className="link-line flex-1">{url.replace(/^https:\/\//, "")}</span>
                  <ArrowUpRight aria-hidden strokeWidth={1.5} className="size-4 shrink-0 self-center text-mist group-hover:text-signal-deep" />
                </a>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  );
}
