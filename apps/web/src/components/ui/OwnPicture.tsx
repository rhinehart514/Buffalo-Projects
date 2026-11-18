"use client";

/**
 * OwnPicture - a picture over what is under it, and the person's own project
 * pictures read with their sign-in. Shared by Face and Thumb so a picture
 * seen once on a visit is simply there the next time.
 */

import { useEffect, useState } from "react";

import styles from "./OwnPicture.module.css";

import { authorizedRequest } from "@/lib/http/clientRequest";

/** Picture addresses already drawn once on this visit. */
export const shownPictures = new Set<string>();
/** Marks that had no picture to give: not asked for again on this visit. */
export const missedPictures = new Set<string>();

export type PictureState = "waiting" | "shown" | "failed";

/** The fade a face or thumb arrives with: its initial never pops in. */
export const appearClass = styles["appear"];

/**
 * A picture over what is under it. The first time it loads it fades in;
 * every time after (a menu reopened, a layout switched) it is simply there.
 * If it can't be loaded it draws nothing, and what is under it stays.
 */
export function Arriving({
  src,
  alt = "",
  lazy,
}: {
  src: string;
  alt?: string;
  lazy?: boolean;
}) {
  const [state, setState] = useState<PictureState>(
    shownPictures.has(src) ? "shown" : "waiting",
  );
  return state === "failed" ? null : (
    <img
      data-slot="picture"
      src={src}
      alt={alt}
      loading={lazy ? "lazy" : undefined}
      decoding="async"
      referrerPolicy="no-referrer"
      className={styles["arrive"]}
      data-shown={state === "shown" ? "" : undefined}
      onLoad={() => {
        shownPictures.add(src);
        setState("shown");
      }}
      onError={() => setState("failed")}
    />
  );
}

const pictures = new Map<string, Promise<string | null>>();
/** Pictures already loaded, so a screen arriving later draws them at once. */
const loaded = new Map<string, string>();

/** One of the person's own project pictures, read with their sign-in. */
function ownPicture(path: string): Promise<string | null> {
  const known = pictures.get(path);
  if (known) {
    return known;
  }
  const loading = authorizedRequest(path)
    .then((response) => response.blob())
    .then((blob) => {
      const url = URL.createObjectURL(blob);
      loaded.set(path, url);
      return url;
    })
    .catch(() => null);
  pictures.set(path, loading);
  return loading;
}

/**
 * The picture a project's own page offers, filling whatever holds it. Draws
 * nothing until it has loaded, so what is under it shows meanwhile.
 */
export function OwnPicture({ path, alt = "" }: { path: string; alt?: string }) {
  // Only our own routes need the sign-in. A picture the owner put up is at an
  // address that shows it to whoever holds it.
  const own = path.startsWith("/api/");
  const [fetched, setFetched] = useState<string | null>(
    loaded.get(path) ?? null,
  );
  useEffect(() => {
    if (!own) {
      return undefined;
    }
    let live = true;
    void ownPicture(path).then((arrived) => {
      if (live) {
        setFetched(arrived);
      }
    });
    return () => {
      live = false;
    };
  }, [own, path]);
  const url = own ? fetched : path;
  return url ? <Arriving key={url} src={url} alt={alt} /> : null;
}
