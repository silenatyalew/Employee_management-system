import { useEffect, useState } from "react";
import { ThemeContext } from "./theme";

const STORAGE_KEY = "app-theme";

function readTheme() {
  return localStorage.getItem(STORAGE_KEY) === "Dark" ? "Dark" : "Light";
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readTheme);

  // The "dark" class on the html element turns on the dark colors in index.css.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "Dark");
  }, [theme]);

  function setTheme(next) {
    if (next !== "Dark" && next !== "Light") return;

    localStorage.setItem(STORAGE_KEY, next);
    setThemeState(next);
  }

  function toggleTheme() {
    setTheme(theme === "Dark" ? "Light" : "Dark");
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
