import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";

const SearchContext = createContext(null);

export function SearchProvider({ children }) {
  const location = useLocation();
  const [state, setState] = useState({ path: location.pathname, query: "" });

  // The search text belongs to one page. It clears when the page changes.
  const searchQuery = state.path === location.pathname ? state.query : "";

  const setSearchQuery = useCallback(
    (query) => {
      setState({ path: location.pathname, query });
    },
    [location.pathname]
  );

  const value = useMemo(
    () => ({ searchQuery, setSearchQuery }),
    [searchQuery, setSearchQuery]
  );

  return (
    <SearchContext.Provider value={value}>
      {children}
    </SearchContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSearch() {
  return useContext(SearchContext);
}
