import { useEffect, useState, type ReactNode } from "react";
import { LangContext, initialLang } from "./lang";
import { strings, type Lang } from "./strings";

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = (l: Lang) => {
    localStorage.setItem("lang", l);
    setLangState(l);
  };
  return <LangContext.Provider value={{ lang, setLang, t: strings[lang] }}>{children}</LangContext.Provider>;
}
