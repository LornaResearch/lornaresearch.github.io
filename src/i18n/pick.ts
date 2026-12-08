import type { Lang } from "./strings";

/** Content that exists in one or more languages. A plain string is language-neutral. */
export type Text = string | Partial<Record<Lang, string>>;

/** The text in `lang` if it exists, otherwise the first available version, with the language actually used. */
export function pick(text: Text, lang: Lang): { text: string; lang: Lang | null } {
  if (typeof text === "string") return { text, lang: null };
  const found = text[lang] !== undefined ? lang : (Object.keys(text) as Lang[]).find((l) => text[l] !== undefined);
  return found ? { text: text[found]!, lang: found } : { text: "", lang: null };
}
