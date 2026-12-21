"use client";

import { useEffect } from "react";

import styles from "./BuffaloProjectsMark.module.css";

import { useNavigationPending } from "@/components/common/navigationPending";
import { cn } from "@/lib/utils";

/** One turn of the rocket in 24 frames, side by side; the still is its first. */
const TURN = "/brand/buffalo-projects-rocket-3d-turn.webp";

/**
 * The brand in a top bar or footer: the rocket in 3D, the launch film's
 * model rendered ahead of time, so nothing draws while it rests. It turns
 * once when its link is hovered. With `signal`, it is the one loading signal
 * at the top of the shell: while a link's page is on the way it keeps turning
 * (after a beat, so a quick move shows nothing) and rests when the page
 * lands. With `working`, it turns for as long as it is shown: the loader's
 * mark (`RocketLoader`). An agent's face is still the dot rocket,
 * `BuffaloMark`.
 */
export function BuffaloProjectsMark({
  className,
  signal = false,
  working = false,
}: {
  className?: string;
  signal?: boolean;
  working?: boolean;
}) {
  const pending = useNavigationPending();
  const loading = working || (signal && pending);

  // Fetch the turn after the page has painted, so a first hover has frames.
  useEffect(() => {
    new window.Image().src = TURN;
  }, []);

  return (
    <span
      data-slot="brand-rocket"
      data-state={loading ? "working" : "idle"}
      className={cn(styles["rocket"], className)}
      aria-hidden="true"
    />
  );
}
