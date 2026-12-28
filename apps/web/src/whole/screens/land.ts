import { useEffect, useSyncExternalStore } from "react";

import { readAppData } from "../appDataClient";

import { logger } from "@/utils/logger";

/** Buffalo and WNY as dots, and where each town sits on them. */
export interface Land {
  readonly w: number;
  readonly h: number;
  readonly dots: readonly (readonly [number, number])[];
  readonly towns: ReadonlyMap<string, readonly [number, number]>;
}

interface LandFile {
  readonly w: number;
  readonly h: number;
  readonly dots: readonly (readonly [number, number])[];
  readonly towns: Readonly<Record<string, readonly [number, number]>>;
}

/** Places on the map that aren't towns in the file. */
const ALSO: readonly [string, readonly [number, number]][] = [
  ["Snyder", [548, 319]],
  ["Niagara University", [407, 193]],
  ["Getzville", [562, 280]],
];

let land: Land | null = null;
let asked = false;
const waiting = new Set<() => void>();

function ask() {
  if (asked) {
    return;
  }
  asked = true;
  readAppData<LandFile>("land").then(
    ({ towns, ...file }) => {
      land = { ...file, towns: new Map([...Object.entries(towns), ...ALSO]) };
      for (const tell of waiting) {
        tell();
      }
    },
    (error: Error) => {
      // The next screen that draws it asks again; until then it shows none.
      asked = false;
      logger.error("The map’s dots didn’t load", error);
    },
  );
}

const subscribe = (tell: () => void) => {
  waiting.add(tell);
  return () => waiting.delete(tell);
};

/** The land once it is here, asked for by the first screen that draws it. */
export function useLand(): Land | null {
  useEffect(ask, []);
  return useSyncExternalStore(
    subscribe,
    () => land,
    () => null,
  );
}
