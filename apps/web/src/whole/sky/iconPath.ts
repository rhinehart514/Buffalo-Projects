let paths = new Map<string, string>();

/** The outlines arrive with everything open in Buffalo (`client.ts`). */
export const drawIconsFrom = (icons: Readonly<Record<string, string>>) => {
  paths = new Map(Object.entries(icons));
};

/** The outline the sky and a tile draw for an icon's name. */
export const iconPath = (name: string): string =>
  paths.get(name) ?? paths.get("Lightbulb") ?? "";
