import type { ComponentType } from "react";

import type { ShellPlaceKey, YourPlace } from "./publicNavigation";

import {
  BookmarkSimple,
  Bot,
  Briefcase,
  Buildings,
  Calendar,
  CurrencyDollar,
  GridFour,
  MapTrifold,
  Plus,
  Storefront,
} from "@/icons";

export type PlaceIcon = ComponentType<{
  size?: number;
  weight?: "regular" | "bold" | "fill";
  "aria-hidden"?: boolean;
}>;

/** Each place's icon in the sidebar, the phone bar and the command menu. */
export const PLACE_ICONS: Record<ShellPlaceKey | YourPlace["key"], PlaceIcon> =
  {
    jobs: Briefcase,
    events: Calendar,
    organizations: Buildings,
    funding: CurrencyDollar,
    "places-to-sell": Storefront,
    map: MapTrifold,
    projects: GridFour,
    agents: Bot,
    saved: BookmarkSimple,
    start: Plus,
  };
