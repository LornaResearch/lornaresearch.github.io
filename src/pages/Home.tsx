import { useEffect } from "react";
import { useLang } from "../i18n/lang";
import { Hero } from "../sections/Hero";
import { FeaturedResearch } from "../sections/FeaturedResearch";
import { cves, findings } from "../data/publications";
import { About } from "../sections/About";
import { Contact } from "../sections/Contact";

export default function Home() {
  const { t } = useLang();
  useEffect(() => {
    document.title = t.titles.home;
  }, [t]);
  return (
    <>
      <Hero />
      <FeaturedResearch id="cve" hex="0x01" title={t.nav.cve} items={cves} />
      <FeaturedResearch id="research" hex="0x02" title={t.research.title} items={findings} />
      <About />
      <Contact />
    </>
  );
}
