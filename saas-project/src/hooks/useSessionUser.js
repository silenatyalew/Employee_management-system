import { useEffect, useState } from "react";

// Read the logged-in user from the session storage.
export function readSessionUser() {
  try {
    return JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

// Save some fields of the user and tell the open pages about it.
export function updateSessionUser(patch) {
  const current = readSessionUser() || {};
  const next = { ...current, ...patch };

  sessionStorage.setItem("user", JSON.stringify(next));
  window.dispatchEvent(new Event("session-user-updated"));

  return next;
}

// A hook that keeps the user in state and updates on every change.
export default function useSessionUser() {
  const [user, setUser] = useState(readSessionUser);

  useEffect(() => {
    function refresh() {
      setUser(readSessionUser());
    }

    window.addEventListener("session-user-updated", refresh);

    return () => window.removeEventListener("session-user-updated", refresh);
  }, []);

  return user;
}
