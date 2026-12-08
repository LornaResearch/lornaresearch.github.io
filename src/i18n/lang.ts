import { createContext, useContext } from "react";
import { langs, strings, type Lang, type Strings } from "./strings";

export type { Lang } from "./strings";

/** Stored choice first, then the browser language, then English. */
export function initialLang(): Lang {
  const stored = localStorage.getItem("lang");
  if (langs.includes(stored as Lang)) return stored as Lang;
  return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
}

export const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: Strings }>({
  lang: "en",
  setLang: () => {},
  t: strings.en,
});

export const useLang = () => useContext(LangContext);

export { pick, type Text } from "./pick";
