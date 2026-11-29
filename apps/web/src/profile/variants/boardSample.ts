// HARNESS: sample projects for the board variants, so each structure is
// judged at the count a working builder carries. Deleted with the harness.

import type { PersonRef } from "../modelShared";
import { projectPath } from "../paths";
import type { ProjectRow } from "../tableModel";

import {
  PRODUCT_STAGES,
  type ProductStage,
  type ProductState,
} from "@/projectImport/productState";

/** What every board variant reads about one project. */
export interface BoardProject {
  readonly id: string;
  readonly name: string;
  readonly line: string | null;
  readonly href: string | null;
  readonly picture: string | null;
  readonly icon: string | null;
  readonly product: ProductState | null;
  readonly sharing: string;
  readonly opens: readonly number[];
  readonly opensTotal: number;
  readonly people: readonly PersonRef[];
  readonly next: {
    readonly text: string;
    readonly meta: string | null;
    /** The builder is the one who moves it: a question, news, or a step only they can take. */
    readonly yours: boolean;
  };
  /** Opens per day, the last fourteen, today last. */
  readonly days: readonly number[];
  /** The best open call it fits, when it fits one. */
  readonly fit: { readonly name: string; readonly from: string } | null;
  /** What is waiting, in the words it arrived in, when someone asked. */
  readonly ask: {
    readonly who: PersonRef;
    readonly said: string;
    readonly when: string;
  } | null;
  readonly sample: boolean;
}

const WORD: Record<ProductStage, string> = {
  idea: "Idea",
  building: "Building",
  live: "Live",
  used: "Used",
  paid: "Paid",
};

const NEEDS: Record<ProductStage, string> = {
  idea: "a name",
  building: "a repo, an address or a photo",
  live: "a working link",
  used: "someone opens it",
  paid: "a result that counts revenue",
};

function stage(at: ProductStage, proof: string, quiet = false): ProductState {
  const index = PRODUCT_STAGES.indexOf(at);
  const after = PRODUCT_STAGES[index + 1];
  return {
    stage: at,
    word: WORD[at],
    proof,
    line: `${WORD[at]} · ${proof}`,
    quiet,
    path: PRODUCT_STAGES.map((step, i) => ({
      stage: step,
      word: WORD[step],
      reached: i <= index,
      needs: NEEDS[step],
    })),
    next: after
      ? {
          stage: after,
          word: WORD[after],
          needs: NEEDS[after],
          line: `${WORD[after]} next: ${NEEDS[after]}`,
        }
      : null,
    lastAt: null,
    last: quiet ? "5 wk ago" : "2 d ago",
  };
}

function person(name: string): PersonRef {
  const initials = name
    .split(" ")
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2);
  return { name, initials, photo: null };
}

const NONE = Array.from({ length: 12 }, () => 0);
const ZERO14 = Array.from({ length: 14 }, () => 0);

export function fromRow(row: ProjectRow): BoardProject {
  return {
    id: row.id,
    name: row.name,
    line: row.line,
    href: row.projectId || row.coOwnerOf ? projectPath(row) : null,
    picture: row.picture,
    icon: row.icon,
    product: row.product,
    sharing: row.sharing.word,
    opens: row.opens,
    opensTotal: row.opensTotal,
    people: row.people,
    next: {
      text: row.next.text || (row.product?.next?.line ?? ""),
      meta: row.next.meta ?? null,
      yours: Boolean(row.next.question || row.next.news || row.needsYou),
    },
    days: row.opensDaily.slice(-14),
    fit: row.fits[0]
      ? { name: row.fits[0].name, from: row.fits[0].from }
      : null,
    ask: null,
    sample: false,
  };
}

export const SAMPLE: readonly BoardProject[] = [
  {
    id: "sample-ceramics",
    name: "Lakeside Ceramics",
    line: "Wheel-thrown mugs and bowls, sold at the Elmwood market",
    href: null,
    picture: null,
    icon: null,
    product: stage("paid", "Revenue $1,240 in 90 days · from Square"),
    sharing: "Public",
    opens: [2, 4, 3, 6, 5, 8, 7, 9, 12, 10, 14, 16],
    opensTotal: 96,
    people: [person("Dana Okafor"), person("Ray Lin"), person("Mo Haddad")],
    next: {
      text: "Restock note for the Dec 7 market",
      meta: "You said you'd add one",
      yours: true,
    },
    days: [0, 1, 0, 2, 3, 1, 0, 1, 2, 4, 1, 0, 2, 3],
    fit: {
      name: "Holiday vendor, Elmwood Village Market",
      from: "Elmwood Village Association",
    },
    ask: null,
    sample: true,
  },
  {
    id: "sample-mural",
    name: "Hertel mural, block 3",
    line: "A 60-foot wall about the Scajaquada, painted with the block club",
    href: null,
    picture: null,
    icon: null,
    product: stage("building", "a photo of it, no address yet"),
    sharing: "Team",
    opens: NONE,
    opensTotal: 0,
    people: [person("Iris Bell"), person("Tom Wójcik")],
    next: {
      text: "Iris asked when the scaffold comes down",
      meta: "Answer in place",
      yours: true,
    },
    days: ZERO14,
    fit: null,
    ask: {
      who: person("Iris Bell"),
      said: "When does the scaffold come down? The block club wants to plan the unveiling for a Saturday.",
      when: "3 h ago",
    },
    sample: true,
  },
  {
    id: "sample-tools",
    name: "Five Points tool library",
    line: "Borrow a drill, a ladder or a tile saw on the West Side",
    href: null,
    picture: null,
    icon: null,
    product: stage("used", "14 opens, 2 answers this month"),
    sharing: "Public",
    opens: [0, 0, 1, 2, 1, 3, 2, 4, 3, 5, 4, 6],
    opensTotal: 31,
    people: [
      person("Ana Cruz"),
      person("Lee Park"),
      person("Sam Ortiz"),
      person("Jo Brandt"),
      person("Kai Moss"),
    ],
    next: {
      text: "Send it to the Niagara Branch librarian",
      meta: "Moves to Paid when it earns",
      yours: false,
    },
    days: [0, 0, 1, 0, 2, 1, 0, 0, 1, 2, 0, 1, 3, 2],
    fit: {
      name: "Community grant, round 2",
      from: "Erie County Neighborhood Fund",
    },
    ask: null,
    sample: true,
  },
  {
    id: "sample-bikes",
    name: "Westside bike co-op",
    line: "Open shop hours and a parts list anyone can check",
    href: null,
    picture: null,
    icon: null,
    product: stage("live", "answered 3 h ago"),
    sharing: "Public",
    opens: NONE,
    opensTotal: 0,
    people: [],
    next: {
      text: "Send it to someone",
      meta: "Moves to Used when they open it",
      yours: false,
    },
    days: ZERO14,
    fit: { name: "Shop mechanic, part time", from: "GObike Buffalo" },
    ask: null,
    sample: true,
  },
  {
    id: "sample-podcast",
    name: "Riverline",
    line: "A podcast about who works the grain elevators now",
    href: null,
    picture: null,
    icon: null,
    product: stage("used", "6 opens this month"),
    sharing: "Public",
    opens: [0, 0, 0, 0, 0, 1, 0, 2, 1, 0, 1, 1],
    opensTotal: 6,
    people: [person("Bea Nowak")],
    next: {
      text: "Bea opened episode 4 twice",
      meta: "Seen yesterday",
      yours: true,
    },
    days: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 1],
    fit: null,
    ask: {
      who: person("Bea Nowak"),
      said: "Opened episode 4 twice and saved it.",
      when: "yesterday",
    },
    sample: true,
  },
  {
    id: "sample-chairs",
    name: "Kensington chair run",
    line: "Twelve ash chairs from one fallen tree",
    href: null,
    picture: null,
    icon: null,
    product: stage("building", "a photo of it, no address yet", true),
    sharing: "Only you",
    opens: NONE,
    opensTotal: 0,
    people: [],
    next: { text: "Add a working link", meta: "Moves to Live", yours: false },
    days: ZERO14,
    fit: null,
    ask: null,
    sample: true,
  },
  {
    id: "sample-grants",
    name: "Small press grant tracker",
    line: null,
    href: null,
    picture: null,
    icon: null,
    product: stage("idea", "no repo, address or photo yet"),
    sharing: "Only you",
    opens: NONE,
    opensTotal: 0,
    people: [],
    next: {
      text: "Say what it is in a line",
      meta: "Moves to Building with a repo, address or photo",
      yours: false,
    },
    days: ZERO14,
    fit: null,
    ask: null,
    sample: true,
  },
];
