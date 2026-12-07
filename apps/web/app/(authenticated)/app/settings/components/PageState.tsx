"use client";

import { StatusWord } from "@/components/ui/StatusWord";
import type { BuilderPrivacy } from "@/domain/builderPrivacy";

/**
 * Your page's state as one word: whether anyone can open it right now. It
 * reads both your own choice and whether public pages are open at all.
 */
export function pageState(
  privacy: BuilderPrivacy,
  open: boolean,
): { word: string; live: boolean } {
  if (privacy === "private") {
    return { word: "Private", live: false };
  }
  if (!open) {
    return { word: "Not open yet", live: false };
  }
  return privacy === "link"
    ? { word: "Link only", live: true }
    : { word: "Public", live: true };
}

export function PageState({
  privacy,
  open,
}: {
  privacy: BuilderPrivacy;
  open: boolean;
}) {
  const state = pageState(privacy, open);
  return (
    <StatusWord status={state.live ? "live" : "idle"}>{state.word}</StatusWord>
  );
}
