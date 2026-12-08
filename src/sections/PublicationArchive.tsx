import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { Search } from "lucide-react";
import { articles, categories, type Category } from "../data/publications";
import type { Text } from "../i18n/pick";
import { useLang } from "../i18n/lang";

// Search matches every language version, not just the one on screen.
const all = (t: Text) => (typeof t === "string" ? t : Object.values(t).join(" "));
import { PublicationRow } from "../components/publications/PublicationRow";

export function PublicationArchive() {
  const { t } = useLang();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const raw = params.get("category");
  const active = categories.includes(raw as Category) ? (raw as Category) : null;

  // Only offer categories that have entries, so no filter ever leads to an empty list by design.
  const counts = useMemo(() => {
    const c = new Map<Category, number>();
    for (const p of articles) c.set(p.category, (c.get(p.category) ?? 0) + 1);
    return c;
  }, []);

  const q = query.trim().toLowerCase();
  const results = articles.filter(
    (p) =>
      (!active || p.category === active) &&
      (!q || [all(p.title), all(p.description), p.category, t.categories[p.category], ...(p.cve ?? [])].join(" ").toLowerCase().includes(q)),
  );

  const select = (c: Category | null) => setParams(c ? { category: c } : {}, { replace: true });

  const chip = (label: string, isActive: boolean, onClick: () => void, count: number) => (
    <button
      key={label}
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      className={`meta whitespace-nowrap border px-3 py-2 transition-colors duration-300 ${
        isActive ? "border-ink bg-ink text-paper" : "border-ink/25 text-slate hover:border-ink hover:text-ink"
      }`}
    >
      {label} <span className="opacity-60">{count}</span>
    </button>
  );

  return (
    <section aria-label={t.archive.title}>
      <div className="flex flex-col gap-6 border-b border-ink pb-8 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label={t.archive.filter} className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
          {chip(t.archive.all, !active, () => select(null), articles.length)}
          {categories
            .filter((c) => counts.has(c))
            .map((c) => chip(t.categories[c], active === c, () => select(active === c ? null : c), counts.get(c)!))}
        </div>
        <label className="flex items-center gap-3 border-b border-ink pb-2 lg:w-72">
          <Search aria-hidden strokeWidth={1.25} className="size-4 text-mist" />
          <span className="sr-only">{t.archive.search}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.archive.placeholder}
            className="w-full bg-transparent text-sm outline-none placeholder:text-mist"
          />
        </label>
      </div>

      <p className="meta mt-6 text-mist" aria-live="polite">
        {t.archive.entries(results.length)}
      </p>

      <ul className="mt-4">
        <AnimatePresence initial={false} mode="popLayout">
          {results.map((p) => (
            <motion.li
              key={p.slug}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <PublicationRow p={p} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {results.length === 0 ? (
        <p className="display border-t border-ink py-16 text-5xl text-mist">{t.archive.empty}</p>
      ) : (
        <div className="border-t border-ink" />
      )}
    </section>
  );
}
