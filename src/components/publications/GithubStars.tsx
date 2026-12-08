import { Star } from "lucide-react";
import { useLang } from "../../i18n/lang";

/** "★ 81.8K" linking to the repo. Get `stars` from useGithubStars and only render once it is known. */
export function GithubStars({ repo, stars }: { repo: string; stars: number }) {
  const { t } = useLang();
  const n = new Intl.NumberFormat(t.locale, { notation: "compact", maximumFractionDigits: 1 }).format(stars);
  return (
    <a href={`https://github.com/${repo}`} target="_blank" rel="noreferrer" className="link-line inline-flex items-center gap-1.5">
      <Star aria-hidden strokeWidth={1.5} className="size-[0.9em] fill-current" />
      {n}
    </a>
  );
}
