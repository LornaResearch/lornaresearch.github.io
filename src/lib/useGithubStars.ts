import { useEffect, useState } from "react";

const TTL = 60 * 60 * 1000; // the unauthenticated GitHub API allows 60 requests an hour per visitor
const inflight = new Map<string, Promise<number | undefined>>();

function fetchStars(repo: string): Promise<number | undefined> {
  const key = `gh-stars:${repo}`;
  try {
    const cached = JSON.parse(sessionStorage.getItem(key) ?? "null") as { n: number; t: number } | null;
    if (cached && Date.now() - cached.t < TTL) return Promise.resolve(cached.n);
  } catch {
    // storage unavailable or corrupt: fetch again
  }
  let p = inflight.get(repo);
  if (!p) {
    p = fetch(`https://api.github.com/repos/${repo}`)
      .then((r) => (r.ok ? r.json() : undefined))
      .then((d: { stargazers_count?: unknown } | undefined) => {
        const n = typeof d?.stargazers_count === "number" ? d.stargazers_count : undefined;
        if (n !== undefined) {
          try {
            sessionStorage.setItem(key, JSON.stringify({ n, t: Date.now() }));
          } catch {
            // ignore
          }
        }
        return n;
      })
      .catch(() => undefined);
    inflight.set(repo, p);
  }
  return p;
}

/** Live star count of a GitHub repo ("owner/name"); undefined while loading or if GitHub is unreachable. */
export function useGithubStars(repo: string | undefined): number | undefined {
  const [stars, setStars] = useState<{ repo: string; n: number }>();
  useEffect(() => {
    if (!repo) return;
    let live = true;
    fetchStars(repo).then((n) => {
      if (live && n !== undefined) setStars({ repo, n });
    });
    return () => {
      live = false;
    };
  }, [repo]);
  return stars && stars.repo === repo ? stars.n : undefined;
}
