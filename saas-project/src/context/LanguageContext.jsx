import { useEffect, useState } from "react";
import { translations } from "../i18n/dictionary";
import { LanguageContext } from "./language";

const STORAGE_KEY = "app-language";

function readLanguage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === "Amharic" ? "Amharic" : "English";
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(readLanguage);

  // Tell the browser which language the page is in.
  useEffect(() => {
    document.documentElement.lang = language === "Amharic" ? "am" : "en";
  }, [language]);

  function setLanguage(next) {
    if (next !== "Amharic" && next !== "English") return;

    localStorage.setItem(STORAGE_KEY, next);
    setLanguageState(next);
  }

  // Return the text for a key. Fall back to English, then to the key itself.
  function t(key) {
    const table = translations[language] || translations.English;

    if (table[key] !== undefined) return table[key];
    if (translations.English[key] !== undefined) return translations.English[key];

    return key;
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
