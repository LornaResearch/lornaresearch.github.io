import { Suspense, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Nav } from "../components/navigation/Nav";
import { Footer } from "../components/layout/Footer";
import { useLang } from "../i18n/lang";

export function MainLayout() {
  const { pathname, hash } = useLocation();
  const { t } = useLang();

  // Scroll to the hash target after navigation, otherwise to the top of the new page.
  useEffect(() => {
    if (hash) {
      requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  return (
    <>
      <a href="#main" className="meta sr-only z-[60] bg-ink p-3 text-paper focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        {t.skip}
      </a>
      <Nav />
      <main id="main">
        <Suspense fallback={<div className="min-h-screen" />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      {/* Print-sheet frame around the viewport, desktop only. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[70] hidden border-[5px] border-signal md:block" />
    </>
  );
}
