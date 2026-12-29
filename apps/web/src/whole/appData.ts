import "server-only";

import LAND from "./screens/map.json";
import ICONS from "./sky/icons.json";

import OPENINGS from "@/intent/openings.json";
import RULES from "@/intent/rules.json";

/** What the working screens look things up in, by the name they ask for. */
export const APP_DATA = {
  openings: OPENINGS,
  rules: RULES,
  icons: ICONS,
  land: LAND,
} as const;

export type AppDataName = keyof typeof APP_DATA;

export const isAppData = (name: string): name is AppDataName =>
  Object.hasOwn(APP_DATA, name);
