/*
 * What a person wants from Buffalo, in their own pick (Jacob, 12/15: "ask
 * for preferences: build my product 0-1, funding, mentors, jobs"). Asked
 * once, on the door and when bringing projects in; private to the person,
 * read by their own agent on their week, deleted with the account. It
 * decides which parts of the route we show them, never their Stage, and we
 * never match, rank or pick people for anyone from it.
 */

export const WANTS = ["build", "funding", "mentors", "jobs"] as const;
export type Want = (typeof WANTS)[number];

export const WANT_WORDS: Readonly<
  Record<Want, { readonly name: string; readonly line: string }>
> = {
  build: {
    name: "Build my product",
    line: "From an idea to people using it: your Stage and what moves it next",
  },
  funding: {
    name: "Funding",
    line: "Grants, investment, loans and programs, quoted from each organizer",
  },
  mentors: {
    name: "Mentors",
    line: "Programs whose own pages offer mentors, and a room every Tuesday",
  },
  jobs: {
    name: "Jobs",
    line: "Open roles across Western New York, read from employers daily",
  },
};

/** The wants a link or a stored list names, in our order; anything else is dropped. */
export function wantsOf(
  value: string | readonly string[] | null | undefined,
): Want[] {
  const said = new Set(
    [value ?? []]
      .flat()
      .flatMap((part) =>
        part.split(",").map((word) => word.trim().toLowerCase()),
      ),
  );
  return WANTS.filter((want) => said.has(want));
}

/** The words an agent line ends with: "What I want from Buffalo: funding and mentors." */
export function wantsSentence(wants: readonly Want[]): string {
  const names = wants.map((want) =>
    want === "build" ? "building my product" : want,
  );
  if (!names.length) {
    return "";
  }
  const listed =
    names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `What I want from Buffalo: ${listed}.`;
}
