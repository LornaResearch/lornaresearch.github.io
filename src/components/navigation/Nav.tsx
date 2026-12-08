import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { Logo } from "../ui/Logo";
import { navLinks } from "./links";
import { LangSwitch } from "./LangSwitch";
import { useLang } from "../../i18n/lang";

export function Nav() {
  const { t } = useLang();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    firstLink.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);


  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-colors duration-500 ${
        open ? "border-transparent text-paper" : scrolled ? "border-ink bg-paper text-ink" : "border-transparent bg-paper text-ink"
      }`}
    >
      <nav aria-label={t.nav.primary} className="mx-auto flex max-w-[1440px] items-center justify-between px-3 py-2.5 md:px-6">
        <Link to="/" aria-label={t.home} className="relative z-10">
          <Logo size={52} />
        </Link>

        <ul className="hidden items-center gap-6 md:flex lg:gap-10">
          {navLinks.map((l) => (
            <li key={l.to}>
              <Link to={l.to} className="meta group whitespace-nowrap">
                <span className="hidden normal-case text-mist transition-colors group-hover:text-signal-deep lg:inline">{l.hex} </span>
                <span className="link-line pb-0.5">{t.nav[l.key]}</span>
              </Link>
            </li>
          ))}
          <li>
            <LangSwitch />
          </li>
        </ul>

        <div className="relative z-10 flex items-center gap-4 md:hidden">
        <LangSwitch />
        <button
          ref={menuButton}
          type="button"
          className="meta py-2"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? t.nav.close : t.nav.menu}
        </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            className="fixed inset-0 flex flex-col justify-end bg-ink px-5 pb-14 text-paper md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <ul className="space-y-2">
              {navLinks.map((l, i) => (
                <motion.li
                  key={l.to}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.06 * i + 0.1, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Link ref={i === 0 ? firstLink : undefined} to={l.to} onClick={() => setOpen(false)} className="display flex items-baseline gap-4 text-7xl">
                    <span className="meta normal-case text-signal">{l.hex}</span>
                    {t.nav[l.key]}
                  </Link>
                </motion.li>
              ))}
            </ul>
            <p className="meta mt-12 text-mist">LORNA Research · {t.tagline}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
