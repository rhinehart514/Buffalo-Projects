import {
  MAX_SAVED_OCCUPATIONS,
  type CitationKitMutation,
  type CitationKitView,
} from "./contracts";
import { citationKitText, type CitationKit } from "./kit";
import type { CitationKitStore } from "./store";

interface Dependencies {
  store: CitationKitStore;
  /** Today's kit for a SOC code; null when no kit exists for it. */
  kit: (socCode: string) => CitationKit | null;
  now: () => string;
}

/** Thrown inside a store update to refuse it without writing. */
class Refused extends Error {}

function view(
  occupations: readonly string[],
  kit: Dependencies["kit"],
): CitationKitView {
  return {
    occupations: occupations.flatMap((socCode) => {
      const current = kit(socCode);
      return current
        ? [
            {
              socCode,
              title: current.title,
              path: current.path,
              asOf: current.asOf,
              paragraph: current.paragraph,
              text: citationKitText(current),
            },
          ]
        : [];
    }),
  };
}

/** A person's saved occupations, each with today's paragraph. */
export async function readCitationKit(
  { store, kit }: Pick<Dependencies, "store" | "kit">,
  uid: string,
): Promise<CitationKitView> {
  return view(await store.read(uid), kit);
}

export async function mutateCitationKit(
  { store, kit, now }: Dependencies,
  uid: string,
  mutation: CitationKitMutation,
): Promise<
  | { kind: "saved"; view: CitationKitView }
  | { kind: "unknown" }
  | { kind: "full"; message: string }
> {
  const { action, socCode } = mutation;
  if (action === "save" && !kit(socCode)) {
    return { kind: "unknown" };
  }
  try {
    const occupations = await store.update(
      uid,
      (saved) => {
        const others = saved.filter((code) => code !== socCode);
        if (action === "remove") {
          return others;
        }
        if (others.length >= MAX_SAVED_OCCUPATIONS) {
          throw new Refused();
        }
        return [socCode, ...others];
      },
      now(),
    );
    return { kind: "saved", view: view(occupations, kit) };
  } catch (error) {
    if (error instanceof Refused) {
      return {
        kind: "full",
        message: `You have ${MAX_SAVED_OCCUPATIONS} saved occupations. Remove one to add another.`,
      };
    }
    throw error;
  }
}
