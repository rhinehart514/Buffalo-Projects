/*
 * Whose page this is. A page belongs to the first person it knew, and only
 * a new page belongs to anyone else: screens, module caches and answers still
 * on their way all hold that person's things, and no list of places to clear
 * stays complete. So when somebody else turns out to be signed in, the page
 * goes blank at once, hands out no sign-in, and loads again as theirs.
 * Signing out keeps the page the last person's: its memory still is.
 */

import { z } from "zod";

/** What a browser keeps about the last person that isn't filed under them. */
export const LEFT_IN_BROWSER = {
  /** The address the sign-in field offers again. */
  doorEmail: "bp.door.email",
  /** One line waiting to be said on the next page. */
  doorSaid: "bp.door.said",
  /** The project they last added something to. */
  addTo: "bp.projects.addTo",
  /** What they said about their company, to see which funding fits. */
  fundingFit: "buffalo-funding-fit",
  /** The first-sale plan they followed without an account. */
  sellPlan: "buffalo-projects:first-sale:v1",
  /** What they typed in the new app without an account. */
  wholeApp: "buffalo-projects.whole",
} as const;

/** Where the auth store keeps who was signed in, for the next page's start. */
export const AUTH_STORAGE_KEY = "auth-storage";

export interface SignedIn {
  readonly uid: string;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly photoURL: string | null;
  readonly emailVerified: boolean;
}

/** Private windows and full or blocked storage never stop a switch. */
function quietly(change: () => void): void {
  try {
    change();
  } catch {
    // Nothing was kept, so nothing is left to change.
  }
}

function forget({
  doorSaid,
  addTo,
  fundingFit,
  sellPlan,
  wholeApp,
}: typeof LEFT_IN_BROWSER): void {
  quietly(() => {
    window.sessionStorage.removeItem(doorSaid);
    window.localStorage.removeItem(addTo);
    window.localStorage.removeItem(fundingFit);
    window.localStorage.removeItem(sellPlan);
    window.localStorage.removeItem(wholeApp);
  });
}

/** The next page starts from this record: left as it was, it would switch again. */
function rememberSignedIn(user: SignedIn): void {
  const { uid, email, displayName, photoURL, emailVerified } = user;
  const state = { user: { uid, email, displayName, photoURL, emailVerified } };
  try {
    window.localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ state, version: 0 }),
    );
  } catch {
    // Full: remembering nobody also ends the switch, and always fits.
    quietly(() => window.localStorage.removeItem(AUTH_STORAGE_KEY));
  }
}

const authRecord = z.object({
  state: z.object({ user: z.object({ uid: z.string() }).nullable() }),
});

/** Null when it isn't there, isn't what was kept, or storage is blocked. */
function readKept<Kept>(
  storage: "localStorage" | "sessionStorage",
  key: string,
  shape: z.ZodType<Kept>,
): Kept | null {
  try {
    return shape.parse(JSON.parse(window[storage].getItem(key) ?? "null"));
  } catch {
    return null;
  }
}

/** Who this browser last had signed in, as every tab leaves it. */
function rememberedUid(): string | null {
  const kept = readKept("localStorage", AUTH_STORAGE_KEY, authRecord);
  return kept?.state.user?.uid ?? null;
}

/** Switches this tab made within a minute, this one included. */
function recentSwitches(): number {
  const key = "bp.switches";
  const now = Date.now();
  const before = readKept("sessionStorage", key, z.array(z.number())) ?? [];
  const recent = [...before.filter((at) => now - at < 60_000), now];
  quietly(() => window.sessionStorage.setItem(key, JSON.stringify(recent)));
  return recent.length;
}

/** More than this in a minute is a loop, not a person. */
const MAX_SWITCHES = 5;

/**
 * Nothing of the page shows. If the load is stopped, fails or would go round
 * for ever, a line and a button are there instead of an empty page.
 */
function blank(reload: () => void, helpAfterMs: number): void {
  document.body.style.setProperty("display", "none", "important");
  document.title = "Buffalo Projects";
  window.setTimeout(() => {
    const help = document.createElement("p");
    help.setAttribute("role", "status");
    help.style.padding = "2rem";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Load the page";
    button.style.textDecoration = "underline";
    button.addEventListener("click", reload);
    help.append("The account on this page changed. ", button);
    document.documentElement.append(help);
  }, helpAfterMs);
}

/** Long enough that an ordinary load has replaced the page by then. */
const HELP_AFTER_MS = 5_000;

export function createPagePerson(
  reload: () => void = () => window.location.reload(),
) {
  let person: string | null = null;
  let signedOut = false;
  let leaving = false;

  /** Blank at once, then a new page, unless this tab keeps doing it. */
  const startOver = () => {
    leaving = true;
    const looping = recentSwitches() > MAX_SWITCHES;
    blank(reload, looping ? 0 : HELP_AFTER_MS);
    if (!looping) {
      reload();
    }
  };

  const leaveFor = (user: SignedIn) => {
    quietly(() => {
      const { doorEmail } = LEFT_IN_BROWSER;
      if (window.localStorage.getItem(doorEmail) !== user.email) {
        window.localStorage.removeItem(doorEmail);
      }
    });
    // After a sign-out these were forgotten then, and what's there now was
    // left by whoever used this browser before signing in.
    if (!signedOut) {
      forget(LEFT_IN_BROWSER);
      quietly(() =>
        window.sessionStorage.setItem(
          LEFT_IN_BROWSER.doorSaid,
          `Signed in as ${user.email ?? "someone else"}. Anything the last account hadn’t saved wasn’t kept.`,
        ),
      );
    }
    rememberSignedIn(user);
    // The page going away may still write the last person's record.
    window.addEventListener("pagehide", () => rememberSignedIn(user));
    startOver();
  };

  return {
    /** The person this browser remembers, before Firebase has answered. */
    remember: (uid: string) => {
      person ??= uid;
    },
    /**
     * Back brought this page out of the browser's memory just as it was. If
     * its person has left since, load it again before it is read.
     */
    cameBack: () => {
      if (person && rememberedUid() !== person) {
        startOver();
      }
    },
    /** Nobody is signed in now. The page stays the last person's. */
    signedOut: () => {
      if (person && !signedOut) {
        signedOut = true;
        forget(LEFT_IN_BROWSER);
      }
    },
    /**
     * True when this page is this person's to use. False once it isn't: the
     * page is already blank and loading again, so show and send nothing.
     */
    isFor: (user: SignedIn): boolean => {
      if (leaving) {
        return false;
      }
      person ??= user.uid;
      if (person !== user.uid) {
        leaveFor(user);
        return false;
      }
      signedOut = false;
      return true;
    },
    /** Nobody's again, as a new page is. Only for tests, which share one page. */
    newPage: () => {
      person = null;
      signedOut = false;
      leaving = false;
    },
  };
}

export const pagePerson = createPagePerson();

if (typeof window !== "undefined") {
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      pagePerson.cameBack();
    }
  });
}
