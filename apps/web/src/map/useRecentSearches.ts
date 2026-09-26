import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "buffalo-projects:recent-searches:v1";
const LIMIT = 6;

function read(): string[] {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "[]",
    );
    return Array.isArray(value)
      ? value.filter((entry): entry is string => typeof entry === "string")
      : [];
  } catch {
    return [];
  }
}

/** The searches this device asked most recently, newest first. */
export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    setRecent(read());
  }, []);

  const remember = useCallback((query: string) => {
    const text = query.trim();
    if (!text) {
      return;
    }
    const next = [
      text,
      ...read().filter((entry) => entry.toLowerCase() !== text.toLowerCase()),
    ].slice(0, LIMIT);
    setRecent(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Private browsing can refuse storage; the list still works this visit.
    }
  }, []);

  return { recent, remember };
}
