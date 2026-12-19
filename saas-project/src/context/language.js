import { createContext, useContext } from "react";
import { translations } from "../i18n/dictionary";

// The language value is shared by every page.
export const LanguageContext = createContext(null);

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    return {
      language: "English",
      setLanguage: () => {},
      t: (key) => translations.English[key] || key,
    };
  }

  return context;
}
