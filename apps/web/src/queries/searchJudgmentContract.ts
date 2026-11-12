export const SEARCH_GOALS = ["find", "make"] as const;
export type SearchGoal = (typeof SEARCH_GOALS)[number];
