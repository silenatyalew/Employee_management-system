import { createContext, useContext } from "react";

// The theme value is shared by every page.
export const ThemeContext = createContext(null);

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    return { theme: "Light", setTheme: () => {}, toggleTheme: () => {} };
  }

  return context;
}
