import { motion } from "motion/react";
import { ArrowDown } from "lucide-react";
import { PrintImage } from "../components/ui/PrintImage";
import { formatDate, sortedPublications } from "../data/publications";
import { useLang } from "../i18n/lang";

const ease = [0.22, 1, 0.36, 1] as const;

// Headline lines are pasted-on strips (paper, then the one spot ink) that overlap the image edge.
const strips = ["bg-paper pr-[0.12em]", "bg-signal px-[0.08em]", "bg-paper pr-[0.12em]"];

export function Hero() {
  const { t } = useLang();
  const latest = sortedPublications[0];
  const lines = t.hero.lines.map((text, i) => ({ text, strip: strips[i] }));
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

        <div className="relative mt-4 grid lg:mt-5 lg:min-h-[min(calc(100svh-11rem),640px)] lg:grid-cols-12 lg:gap-5">
          <div className="relative aspect-[4/5] sm:aspect-[5/4] lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:aspect-auto">
            <PrintImage
              priority
              alt={t.hero.alt}
              imgClassName="object-[55%_28%] lg:object-[50%_30%]"
            />
          </div>

          <h1
            id="hero-title"
            className="display relative z-10 -mt-[1.55em] text-[clamp(min(3.6rem,15.5vw),8.5vw,9rem)] leading-[0.9] lg:absolute lg:bottom-0 lg:left-0 lg:mt-0"
          >
            {lines.map((l, i) => (
              <span key={l.text} className="block">
                <motion.span
                  className={`inline-block ${l.strip}`}
                  initial={{ clipPath: "inset(0 100% 0 0)" }}
                  animate={{ clipPath: "inset(0 0% 0 0)" }}
                  transition={{ duration: 0.9, delay: 0.3 + i * 0.14, ease }}
                >
                  {l.text}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.div
            className="mt-10 flex flex-col gap-8 lg:col-span-4 lg:col-start-1 lg:row-start-1 lg:mt-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.8 }}
          >
            <p className="max-w-sm text-xl leading-snug font-medium tracking-tight md:text-2xl">
              {t.hero.intro}
            </p>
            <a href="#latest" className="group meta inline-flex items-center gap-3 self-start">
              <span className="border-b border-ink pb-1 transition-colors group-hover:border-signal group-hover:text-signal-deep">
                {t.hero.cta}
              </span>
              <ArrowDown aria-hidden strokeWidth={1.5} className="size-4 transition-transform duration-500 ease-soft group-hover:translate-y-1" />
            </a>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
