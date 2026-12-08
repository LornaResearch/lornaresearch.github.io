import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { Publication } from "../data/publications";
import { ResearchCard } from "../components/publications/ResearchCard";
import { PublicationRow } from "../components/publications/PublicationRow";
import { SectionHead } from "../components/ui/SectionHead";
import { Reveal } from "../components/ui/Reveal";
import { useLang } from "../i18n/lang";

/** A home list: articles as rows, CVEs as cards. Shows the latest `limit`, then links to the archive. */
export function FeaturedResearch({ id, title, items, limit = 3 }: { id: string; title: string; items: Publication[]; limit?: number }) {
  const { t } = useLang();
  if (!items.length) return null;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-16 px-3 py-16 md:px-6 md:py-24">
      <div className="mx-auto max-w-[1560px] px-3 md:px-5">
        <SectionHead title={title} id={`${id}-title`} aside={<span>{t.research.count(items.length)}</span>} />
        <ol className="mt-8 md:mt-10">
          {items.slice(0, limit).map((p, i) => (
            <li key={p.slug}>
              <Reveal delay={i * 0.08}>
                {p.kind === "research" ? <ResearchCard p={p} /> : <PublicationRow p={p} />}
              </Reveal>
            </li>
          ))}
        </ol>
        <div className="border-t border-ink" />
        {items.length > limit && (
          <Link
            to="/publications"
            className="group meta mt-8 inline-flex items-center gap-3 border border-ink px-4 py-3 transition-colors duration-300 hover:bg-ink hover:text-paper"
          >
            {t.research.more}
            <ArrowRight aria-hidden strokeWidth={1.5} className="size-4 transition-transform duration-500 ease-soft group-hover:translate-x-1" />
          </Link>
        )}
      </div>
    </section>
  );
}
