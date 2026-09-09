"use client";

import { useEffect, useState } from "react";

import styles from "./RotatingSearchHint.module.css";

const hints = [
  "Search Buffalo",
  "Try Buffalo Projects MCP",
  "Buffalo, in your AI tools",
];

export function RotatingSearchHint({ active }: { active: boolean }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!active) {
      return;
    }
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (!document.hidden && !reducedMotion.matches) {
        setIndex((current) => (current + 1) % hints.length);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [active]);

  if (!active) {
    return null;
  }
  return (
    <span className={styles["hint"]} aria-hidden="true">
      <span key={index} className={index ? styles["enter"] : undefined}>
        {hints[index]}
      </span>
    </span>
  );
}
