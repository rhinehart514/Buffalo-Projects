import { globSync, readFileSync } from "node:fs";
import path from "node:path";

import { expect, it } from "vitest";

/*
 * A new page forgets everything a screen kept, so a new screen needs nothing.
 * Two things get past that: asking Firebase who is signed in without asking
 * whose page it is, and the browser's own storage, which outlives the page.
 */

const root = path.resolve(import.meta.dirname, "../../../..");
const files = globSync(["{src,app}/**/*.{ts,tsx}"], { cwd: root }).filter(
  (file) => !/\.test\.tsx?$|__tests__|^src\/test\//u.test(file),
);
const using = (pattern: RegExp) =>
  files
    .filter((file) => pattern.test(readFileSync(path.join(root, file), "utf8")))
    .sort();

it("asks Firebase who is signed in only where the page's person is checked", () => {
  expect(
    using(
      /\bgetAuth\(|\bcurrentUser\b|\bonAuthStateChanged\(|\bsignInWith(?:CustomToken|EmailLink|EmailAndPassword|Popup|Credential)\(/u,
    ).filter((file) => {
      const source = readFileSync(path.join(root, file), "utf8");
      return (
        !source.includes('from "firebase-admin') &&
        !source.includes("pagePerson.isFor")
      );
    }),
    "Read the token with getIdToken(), or check pagePerson.isFor(user) before using them.",
  ).toEqual([]);
});

it("keeps nothing of a person's in the browser unless it is known to be safe", () => {
  expect(
    using(/\b(?:local|session)Storage\b/u),
    "What outlives the page shows to the next person. File it under their uid, or name it in LEFT_IN_BROWSER so a switch forgets it, then list the file here.",
  ).toEqual([
    // LEFT_IN_BROWSER: a switch forgets it.
    "app/(map)/(home)/HomeAsk.tsx",
    "app/(public)/funding/FundingIndex.tsx",
    // Something a visitor asked for before signing in, taken once.
    "src/alerts/saveSearchState.ts",
    // About this browser, whoever uses it.
    "src/census/CensusPing.tsx",
    // Only that a sign-in is under way, taken once.
    "src/components/auth/useHandoffSignIn.ts",
    // LEFT_IN_BROWSER.
    "src/emailDoor/DoorSaid.tsx",
    "src/emailDoor/client.ts",
    "src/emailDoor/contracts.ts",
    // When this browser last looked at public lists.
    "src/jobs/SinceYouLooked.tsx",
    // A review page a maintainer opens as a local file, never on the site.
    "src/jobs/finder/reviewPage.ts",
    // LEFT_IN_BROWSER.
    "src/plan/devicePlan.ts",
    // What a visitor picked before signing in, taken once.
    "src/profile/projects/Wants.tsx",
    // Whether to leave room for dates: yes or no.
    "src/profile/projects/YourAhead.tsx",
    // LEFT_IN_BROWSER.
    "src/profile/projects/addedClient.ts",
    // Words a visitor wrote before signing in, taken once.
    "src/profile/projects/keepHandoff.ts",
    // Filed under the person.
    "src/profile/projects/measures/Queue.tsx",
    // A count, filed under a project only its people can open.
    "src/profile/projects/panes.tsx",
    // Filed under the person.
    "src/profile/yourProjectsStore.ts",
    // When this browser last looked at a public record.
    "src/record/SinceVisit.tsx",
    "src/record/visitMemory.ts",
    // The last news seen, filed under the person.
    "src/releases/whatsNew/WhatsNew.tsx",
    // What a visitor saved before signing in, offered to whoever signs in.
    "src/saved/deviceSaves.ts",
    "src/saved/useSaved.ts",
    // About this browser.
    "src/services/analyticsConsent.ts",
    // Only mentioned in a comment.
    "src/services/firebaseAuth.ts",
    // The page's person: changed to the next one before it loads again.
    "src/services/http/pagePerson.ts",
    "src/stores/authStore.ts",
    // Developer logging, on this browser.
    "src/utils/logger.ts",
    // LEFT_IN_BROWSER.
    "src/whole/Door.tsx",
  ]);
});
