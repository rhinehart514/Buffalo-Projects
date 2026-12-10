/**
 * `/projects?keep=<words>` keeps a project the moment a signed-in visitor
 * lands, which is right only on the way back from "Keep with GitHub". A link
 * anyone can send must never write to someone's account on its own, so the
 * Keep button leaves a one-time marker in this tab, and only a landing that
 * finds the same words in it keeps without asking.
 */
const KEEP_HANDOFF_KEY = "bp.projects.keepHandoff";

type TabStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function tabStorage(): TabStorage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Called as the person leaves for sign-in with a draft to keep. */
export function markKeepHandoff(
  said: string,
  storage: TabStorage | null = tabStorage(),
): void {
  try {
    storage?.setItem(KEEP_HANDOFF_KEY, said);
  } catch {
    // Blocked storage just means the landing asks first.
  }
}

/** True once, and only when this tab sent these exact words to sign-in. */
export function takeKeepHandoff(
  said: string,
  storage: TabStorage | null = tabStorage(),
): boolean {
  try {
    const marked = storage?.getItem(KEEP_HANDOFF_KEY) ?? null;
    storage?.removeItem(KEEP_HANDOFF_KEY);
    return marked !== null && marked === said;
  } catch {
    return false;
  }
}
