import PATHS from "./icons.json";

const paths = new Map(Object.entries(PATHS));
/** The outline the sky and a tile draw for an icon's name. */
export const iconPath = (name: string): string =>
  paths.get(name) || PATHS.Lightbulb;
