import { formatDate, pick, type Publication } from "../../data/publications";
import { useLang } from "../../i18n/lang";

/** Mono metadata line. Shows only fields that exist on the entry, and the content language when it differs from the UI. */
export function PublicationMeta({ p, className = "" }: { p: Publication; className?: string }) {
  const { lang, t } = useLang();
  const contentLang = pick(p.title, lang).lang;
  return (
    <p className={`meta flex flex-wrap items-center gap-x-3 gap-y-1 text-mist transition-colors duration-300 group-hover:text-haze ${className}`}>
      <time dateTime={p.date}>{formatDate(p.date, t.locale)}</time>
      <span aria-hidden>/</span>
      <span>{t.categories[p.category]}</span>
      {p.cve?.map((id) => (
        <span key={id} className="bg-signal px-1.5 py-px text-ink">
          {id}
        </span>
      ))}
      {contentLang && contentLang !== lang && <span className="border border-current px-1.5 py-px">{contentLang.toUpperCase()}</span>}
      {p.placeholder && <span className="border border-current px-1.5 py-px">{t.placeholder}</span>}
    </p>
  );
}
