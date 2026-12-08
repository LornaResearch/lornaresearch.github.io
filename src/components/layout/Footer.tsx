import { Link } from "react-router-dom";
import { site } from "../../config/site";
import { navLinks } from "../navigation/links";
import { Logo } from "../ui/Logo";
import { useLang } from "../../i18n/lang";

const year = new Date().getFullYear();

/** `hexdump -C` layout of an ASCII string: offset, 16 bytes in two groups of 8, then the text. */
function hexdump(text: string) {
  const bytes = [...text].map((c) => c.charCodeAt(0));
  const rows = [];
  for (let o = 0; o < bytes.length; o += 16) {
    const chunk = bytes.slice(o, o + 16);
    const hex = chunk.map((b) => b.toString(16).padStart(2, "0"));
    rows.push({
      offset: o.toString(16).padStart(8, "0"),
      hex: [hex.slice(0, 8).join(" "), hex.slice(8).join(" ")].join("  ").padEnd(48),
      ascii: String.fromCharCode(...chunk),
    });
  }
  return rows;
}

const dump = hexdump("LORNA RESEARCH // INDEPENDENT SECURITY RESEARCH");

export function Footer() {
  const { t } = useLang();
  return (
    <footer className="bg-ink px-3 pt-16 pb-8 text-paper md:px-6">
      <div className="mx-auto max-w-[1560px] px-3 md:px-5">
        <pre aria-hidden className="overflow-hidden font-mono text-[2.05vw] leading-relaxed text-mist sm:text-sm">
          {dump.map((r) => (
            <div key={r.offset}>
              {r.offset}  <span className="text-haze">{r.hex}</span>  |<span className="text-paper">{r.ascii}</span>|
            </div>
          ))}
        </pre>

        <div className="mt-16 flex flex-col gap-12 border-t border-indigo pt-10 md:flex-row md:items-end md:justify-between">
          <Link to="/" aria-label={t.home} className="self-start">
            <Logo size={168} />
          </Link>
          <nav aria-label={t.nav.footer} className="flex flex-col gap-10 sm:flex-row sm:gap-20">
            <ul className="space-y-1">
              {navLinks.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="group display flex items-baseline gap-3 text-3xl">
                    <span className="meta normal-case text-signal">{l.hex}</span>
                    <span className="link-line">{t.nav[l.key]}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {site.social.length > 0 && (
              <ul className="space-y-1">
                {site.social.map((s) => (
                  <li key={s.href}>
                    <a href={s.href} target="_blank" rel="noreferrer me" className="display link-line text-3xl">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </nav>
        </div>
        <div className="meta mt-14 flex flex-col gap-2 text-mist sm:flex-row sm:justify-between">
          <span>
            © {year} {site.name}
          </span>
          <span>{t.tagline}</span>
        </div>
      </div>
    </footer>
  );
}
