import { site } from "../config/site";
import { SectionHead } from "../components/ui/SectionHead";
import { Reveal } from "../components/ui/Reveal";
import { PrintImage } from "../components/ui/PrintImage";
import { useLang } from "../i18n/lang";

export function About() {
  const { t } = useLang();
  const [before, highlight, after] = t.about.statement;
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-16 bg-ink px-3 py-20 text-paper md:px-6 md:py-32">
      <div className="mx-auto max-w-[1560px] px-3 md:px-5">
        <SectionHead title={t.about.title} id="about-title" />

        <div className="mt-14 grid gap-12 lg:grid-cols-12 lg:gap-5">
          {/* Second, tighter crop of the same print: her face against the rain-streaked window. */}
          <Reveal className="lg:col-span-5">
            <figure>
              <div className="crop-marks p-3 text-haze">
                <div className="relative aspect-[4/5] sm:aspect-[16/10] lg:aspect-[4/5]">
                  <PrintImage
                    alt={t.about.alt}
                    imgClassName="origin-[57%_31%] scale-[1.8] object-[57%_31%] sm:scale-[1.15] lg:scale-[1.8]"
                    offset={[-3, 2]}
                  />
                </div>
              </div>
              <figcaption className="meta mt-3 text-haze">{t.about.figure}</figcaption>
            </figure>
          </Reveal>

          <div className="flex flex-col justify-between gap-14 lg:col-span-6 lg:col-start-7">
            <Reveal>
              <p className="text-[1.75rem] leading-[1.2] font-medium tracking-tight md:text-[2.5rem]">
                {before}
                <span className="bg-signal px-1 text-ink [box-decoration-break:clone]">{highlight}</span>
                {after}
              </p>
              <p className="mt-8 max-w-xl leading-relaxed text-haze">
                {t.about.body}
              </p>
              <p className="meta mt-6 text-haze">
                {t.about.by}{" "}
                <a href={site.authorUrl} target="_blank" rel="noreferrer" className="link-line normal-case text-paper">
                  {site.author}
                </a>
              </p>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="meta mb-3 text-haze">{t.about.interestsTitle}</p>
              <ol className="border-t border-indigo">
                {t.about.interests.map((item) => (
                  <li key={item} className="flex items-baseline gap-6 border-b border-indigo py-3.5">
                    <span className="display text-3xl md:text-4xl">{item}</span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
