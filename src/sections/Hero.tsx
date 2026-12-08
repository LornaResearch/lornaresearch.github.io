import { motion } from "motion/react";
import { ArrowDown } from "lucide-react";
import { formatDate, sortedPublications } from "../data/publications";
import { useLang } from "../i18n/lang";

const ease = [0.22, 1, 0.36, 1] as const;

// Headline lines; the middle one is printed on the spot ink.
const strips = ["", "bg-signal px-[0.08em] text-ink", ""];

export function Hero() {
  const { t } = useLang();
  const latest = sortedPublications[0];
  return (
    <section aria-labelledby="hero-title" className="px-3 pt-[5.5rem] pb-4 md:px-6 md:pt-24">
      <div className="crop-marks mx-auto max-w-[1560px] p-3 md:p-5">
        <div className="meta flex items-center justify-between gap-4 border-b border-ink pb-3">
          <span>Lorna / Research</span>
          <span className="hidden md:inline">{t.hero.masthead}</span>
          {latest && (
            <span>
              {t.hero.latest} <time dateTime={latest.date}>{formatDate(latest.date, t.locale)}</time>
            </span>
          )}
        </div>

        {/* Halftone plate (scripts/make-hero.sh): it fades to solid ink, where the headline sits. */}
        <div className="@container relative mt-4 overflow-hidden bg-ink text-paper lg:mt-5">
          <picture>
            <source media="(min-width: 768px)" srcSet="/images/lorna-halftone-wide.png" width={576} height={280} />
            <img
              src="/images/lorna-halftone-tall.png"
              width={300}
              height={375}
              alt={t.hero.alt}
              fetchPriority="high"
              className="block h-auto w-full [image-rendering:pixelated]"
            />
          </picture>
          <h1
            id="hero-title"
            className="display absolute inset-x-0 bottom-0 px-[4cqw] pb-[4cqw] text-[13cqw] leading-[0.9] md:px-[2.5cqw] md:pb-[2.5cqw] md:text-[5.6cqw]"
          >
            {t.hero.lines.map((text, i) => (
              <span key={text} className="block md:inline">
                <motion.span
                  className={`inline-block ${strips[i]}`}
                  initial={{ clipPath: "inset(0 100% 0 0)" }}
                  animate={{ clipPath: "inset(0 0% 0 0)" }}
                  transition={{ duration: 0.9, delay: 0.3 + i * 0.14, ease }}
                >
                  {text}
                </motion.span>
                {i < t.hero.lines.length - 1 && <span className="hidden md:inline"> </span>}
              </span>
            ))}
          </h1>
        </div>

        <motion.div
          className="mt-6 flex flex-col gap-6 md:mt-8 md:flex-row md:items-end md:justify-between"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.8 }}
        >
          <p className="max-w-xl text-xl leading-snug font-medium tracking-tight md:text-2xl">{t.hero.intro}</p>
          <a href="#latest" className="group meta inline-flex shrink-0 items-center gap-3 self-start md:self-end">
            <span className="border-b border-ink pb-1 transition-colors group-hover:border-signal group-hover:text-signal-deep">
              {t.hero.cta}
            </span>
            <ArrowDown aria-hidden strokeWidth={1.5} className="size-4 transition-transform duration-500 ease-soft group-hover:translate-y-1" />
          </a>
        </motion.div>
      </div>
    </section>
  );
}
