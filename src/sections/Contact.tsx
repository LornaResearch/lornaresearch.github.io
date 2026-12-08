import { site } from "../config/site";
import { SectionHead } from "../components/ui/SectionHead";
import { Reveal } from "../components/ui/Reveal";
import { useLang } from "../i18n/lang";

export function Contact() {
  const { t } = useLang();
  const { email, pgpKeyUrl, pgpFingerprint } = site.contact;
  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-16 px-3 py-20 md:px-6 md:py-32">
      <div className="mx-auto max-w-[1560px] px-3 md:px-5">
        <SectionHead hex="0x05" title={t.contact.title} id="contact-title" />
        <Reveal className="mt-12 grid gap-10 lg:grid-cols-12 lg:gap-5">
          <ul className="space-y-1 lg:col-span-5">
            {t.contact.topics.map((topic) => (
              <li key={topic} className="text-xl font-medium tracking-tight md:text-2xl">
                {topic}
              </li>
            ))}
          </ul>
          <div className="@container border-t border-ink pt-6 lg:col-span-6 lg:col-start-7">
            {email ? (
              <a href={`mailto:${email}`} className="display link-line text-[min(9cqw,4.5rem)] whitespace-nowrap">
                {email}
              </a>
            ) : (
              <p className="text-slate">{t.contact.none}</p>
            )}
            {(pgpKeyUrl || pgpFingerprint) && (
              <p className="meta mt-6 text-mist">
                PGP{" "}
                {pgpKeyUrl ? (
                  <a href={pgpKeyUrl} className="link-line text-ink">
                    {pgpFingerprint || "public key"}
                  </a>
                ) : (
                  <span className="text-ink">{pgpFingerprint}</span>
                )}
              </p>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
