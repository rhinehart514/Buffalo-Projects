"use client";

import { m, useInView } from "framer-motion";
import { useRef } from "react";

import { butterTransition } from "@/lib/animations";

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  Java: "#b07219",
  Go: "#00ADD8",
  Rust: "#dea584",
  Ruby: "#701516",
  PHP: "#4F5D95",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Dart: "#00B4AB",
  Shell: "#89e051",
  HTML: "#e34c26",
  CSS: "#563d7c",
  SCSS: "#c6538c",
  Vue: "#41b883",
  Svelte: "#ff3e00",
};

interface Props {
  languages: Record<string, number>;
}

export function LanguageBar({ languages }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.5 });

  const entries = Object.entries(languages).sort(([, a], [, b]) => b - a);
  if (entries.length === 0) {
    return null;
  }

  const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  if (total === 0) {
    return null;
  }

  // Top 5 + "Other"
  const top = entries.slice(0, 5);
  const otherBytes = entries
    .slice(5)
    .reduce((sum, [, bytes]) => sum + bytes, 0);

  return (
    <div ref={ref} className="space-y-2">
      <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
        BUILDING WITH
      </p>

      {/* Bar */}
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-glass-fill-elevated">
        {top.map(([lang, bytes], i) => (
          <m.div
            key={lang}
            initial={{ width: 0 }}
            animate={
              isInView ? { width: `${(bytes / total) * 100}%` } : { width: 0 }
            }
            transition={{ ...butterTransition, delay: i * 0.05 }}
            style={{
              backgroundColor: LANGUAGE_COLORS[lang] ?? "#8b8b8b",
              minWidth: isInView ? "2px" : "0px",
            }}
            title={`${lang}: ${((bytes / total) * 100).toFixed(1)}%`}
          />
        ))}
        {otherBytes > 0 && (
          <m.div
            initial={{ width: 0 }}
            animate={
              isInView
                ? { width: `${(otherBytes / total) * 100}%` }
                : { width: 0 }
            }
            transition={{ ...butterTransition, delay: top.length * 0.05 }}
            style={{
              backgroundColor: "#8b8b8b",
              minWidth: isInView ? "2px" : "0px",
            }}
            title={`Other: ${((otherBytes / total) * 100).toFixed(1)}%`}
          />
        )}
      </div>

      {/* Labels */}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {top.map(([lang, bytes]) => (
          <span
            key={lang}
            className="inline-flex items-center gap-1.5 text-xs text-foreground-secondary"
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{
                backgroundColor: LANGUAGE_COLORS[lang] ?? "#8b8b8b",
              }}
            />
            {lang}{" "}
            <span className="text-foreground/30">
              {((bytes / total) * 100).toFixed(1)}%
            </span>
          </span>
        ))}
        {otherBytes > 0 && (
          <span className="inline-flex items-center gap-1.5 text-xs text-foreground-secondary">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: "#8b8b8b" }}
            />
            Other{" "}
            <span className="text-foreground/30">
              {((otherBytes / total) * 100).toFixed(1)}%
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
