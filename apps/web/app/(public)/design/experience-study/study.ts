export type Direction = "records" | "guided" | "document";
export type Condition = "normal" | "slow" | "offline" | "empty" | "restricted";
export type Scenario = "discover" | "work" | "publish";

export interface StudyProps {
  readonly direction: Direction;
  readonly condition: Condition;
}

export const directions = [
  {
    id: "records",
    name: "A · Connected records",
    hypothesis:
      "Recognize a useful place, inspect its constraints, and act without losing the alternatives.",
  },
  {
    id: "guided",
    name: "B · Guided decisions",
    hypothesis:
      "Answer only what changes the decision; finish one consequential step at a time.",
  },
  {
    id: "document",
    name: "C · Working document",
    hypothesis:
      "Begin with your intention; keep evidence, choices, and revisions attached to the work itself.",
  },
] as const;

export const scenarios = [
  {
    id: "discover",
    label: "1. Find a place",
    task: "You want to make a first physical prototype. Find a plausible place, check access, compare a planning-only alternative, and keep a next step. Do not assume you have a reservation.",
  },
  {
    id: "work",
    label: "2. Continue your work",
    task: "Develop a private sensor-enclosure Project, retain a note through failure and reload, preview a shareable summary, then withdraw it. Your private notes must stay private.",
  },
  {
    id: "publish",
    label: "3. Publish as an operator",
    task: "For a fictional operator with a scoped grant, change access information, inspect the exact public result, recover from a conflicting edit, publish, and withdraw.",
  },
] as const;
