import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { pick, type Publication } from "../../data/publications";
import { useLang } from "../../i18n/lang";
import { PublicationMeta } from "./PublicationMeta";

const hex = (n: number) => `0x${n.toString(16).toUpperCase().padStart(2, "0")}`;

/** One entry, used by the featured list and the archive. Hover prints it in negative. */
export function PublicationRow({ p, index }: { p: Publication; index?: number }) {
  const { lang, t } = useLang();
  const title = pick(p.title, lang);
  const description = pick(p.description, lang);
  const inner = (
    <>
      {index !== undefined && (
        <span aria-hidden className="display pt-1 text-4xl normal-case text-signal md:text-5xl">
          {hex(index + 1)}
        </span>
      )}
      <div className="min-w-0">
        <PublicationMeta p={p} className="mb-4" />
        <h3 lang={title.lang ?? undefined} className="display text-[2.25rem] leading-[0.92] break-words md:text-[3.25rem]">
          {title.text}
        </h3>
        <p lang={description.lang ?? undefined} className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-slate transition-colors duration-300 group-hover:text-haze">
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
        className="hidden size-8 self-start transition-transform duration-500 ease-soft group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-signal md:block"
      />
    </>
  );
  const cls = `group -mx-3 grid gap-x-8 gap-y-4 border-t border-ink px-3 py-8 transition-colors duration-300 hover:bg-ink hover:text-paper focus-visible:bg-ink focus-visible:text-paper md:-mx-5 md:px-5 md:py-10 ${
    index !== undefined ? "grid-cols-[3.5rem_1fr] md:grid-cols-[7rem_1fr_auto]" : "md:grid-cols-[1fr_auto]"
  }`;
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
