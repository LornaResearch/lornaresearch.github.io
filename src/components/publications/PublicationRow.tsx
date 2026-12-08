import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { pick, type Publication } from "../../data/publications";
import { useLang } from "../../i18n/lang";
import { PublicationMeta } from "./PublicationMeta";

/** One entry, used by the featured list and the archive. Hover prints it in negative. */
export function PublicationRow({ p }: { p: Publication }) {
  const { lang, t } = useLang();
  const title = pick(p.title, lang);
  const description = pick(p.description, lang);
  const inner = (
    <>
      <div className="min-w-0">
        <PublicationMeta p={p} className="mb-3" />
        <h3 lang={title.lang ?? undefined} className="text-2xl leading-tight font-semibold tracking-tight break-words md:text-[1.875rem]">
          {title.text}
        </h3>
        <p lang={description.lang ?? undefined} className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-slate transition-colors duration-300 group-hover:text-haze">
          {description.text}
        </p>
        {p.disclosureStatus && (
          <p className="meta mt-4 text-mist transition-colors duration-300 group-hover:text-haze">
            {t.fields.disclosure}: <span className="text-ink transition-colors duration-300 group-hover:text-paper">{pick(p.disclosureStatus, lang).text}</span>
          </p>
        )}
      </div>
      <ArrowUpRight
        aria-hidden
        strokeWidth={1.5}
        className="hidden size-6 self-start transition-transform duration-500 ease-soft group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-signal md:block"
      />
    </>
  );
  const cls = `group -mx-3 grid gap-x-8 gap-y-4 border-t border-ink px-3 py-7 transition-colors duration-300 hover:bg-ink hover:text-paper focus-visible:bg-ink focus-visible:text-paper md:-mx-5 md:grid-cols-[1fr_auto] md:px-5 md:py-8`;
  return p.externalUrl ? (
    <a href={p.externalUrl} target="_blank" rel="noreferrer" className={cls}>
      {inner}
    </a>
  ) : (
    <Link to={`/publications/${p.slug}`} className={cls}>
      {inner}
    </Link>
  );
}
