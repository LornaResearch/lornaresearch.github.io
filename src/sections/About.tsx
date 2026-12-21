import { site } from "../config/site";
import { SectionHead } from "../components/ui/SectionHead";
import { useLang } from "../i18n/lang";

export function About() {
  const { t } = useLang();
  const [before, highlight, after] = t.about.statement;
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-16 bg-ink px-3 py-20 text-paper md:px-6 md:py-32">
      <div className="mx-auto max-w-[1560px] px-3 md:px-5">
        <SectionHead title={t.about.title} id="about-title" />

        <div className="mt-14 grid gap-12 lg:grid-cols-12 lg:gap-5">
          <div className="lg:col-span-5">
            <img
              src="/images/lorna-logo-480.webp"
              srcSet="/images/lorna-logo-480.webp 480w, /images/lorna-logo.png 512w"
              sizes="(min-width: 1024px) 34vw, 90vw"
              width={480}
              height={480}
              loading="lazy"
              alt="Lorna Research"
              className="aspect-square w-full max-w-md"
            />
          </div>

          <div className="flex flex-col justify-between gap-14 lg:col-span-6 lg:col-start-7">
            <div>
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
            </div>
            <div>
              <p className="meta mb-3 text-haze">{t.about.interestsTitle}</p>
              <ol className="border-t border-indigo">
                {t.about.interests.map((item) => (
                  <li key={item} className="flex items-baseline gap-6 border-b border-indigo py-3.5">
                    <span className="display text-3xl md:text-4xl">{item}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
