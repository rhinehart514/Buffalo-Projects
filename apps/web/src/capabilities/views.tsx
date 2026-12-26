import type { ComponentType } from "react";

/**
 * Screens made for one capability, by its name. A capability without one gets
 * AutoView, so a screen is a choice and never what makes it usable.
 */
export const VIEWS: Readonly<Record<string, ComponentType>> = {};
