import { useEffect } from "react";
import { PublicationArchive } from "../sections/PublicationArchive";
import { useLang } from "../i18n/lang";

export default function Publications() {
  const { t } = useLang();
  useEffect(() => {
    document.title = t.titles.publications;
  }, [t]);
  return (
    <div className="mx-auto max-w-[1560px] px-6 pt-28 pb-28 md:px-11 md:pt-32">
      <header className="mb-12 border-t-2 border-ink pt-4 md:mb-16">
        <p className="meta">
          <span className="normal-case text-signal-deep">0x03</span> / {t.archive.label}
        </p>
        <h1 className="display mt-6 text-[clamp(3.5rem,13vw,12rem)]">{t.archive.title}</h1>
        <p className="mt-6 max-w-md text-lg leading-snug font-medium tracking-tight">
          {t.archive.intro}
        </p>
      </header>
      <PublicationArchive />
    </div>
  );
}
