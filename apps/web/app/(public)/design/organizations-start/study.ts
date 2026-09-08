export type Direction = "map" | "directory" | "activity";
export type View = "discover" | "profile" | "manage";

export const directions = [
  { value: "map", label: "Map" },
  { value: "directory", label: "Directory" },
  { value: "activity", label: "Activity" },
] as const;

export const hypotheses = {
  map: "Open an organization without losing your place. Edit beside its public preview.",
  directory:
    "Give each organization room to explain itself. Edit in focused steps.",
  activity:
    "Start with something you can do. Shape the organization in the context of its offers.",
} satisfies Record<Direction, string>;
