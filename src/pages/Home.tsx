import { useEffect } from "react";
import { useLang } from "../i18n/lang";
import { Hero } from "../sections/Hero";
import { FeaturedResearch } from "../sections/FeaturedResearch";
import { articles, cves } from "../data/publications";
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
      <FeaturedResearch id="latest" title={t.research.latest} items={articles} limit={5} />
      <FeaturedResearch id="cve" title={t.nav.cve} items={cves} limit={Infinity} />
      <About />
      <Contact />
    </>
  );
}
