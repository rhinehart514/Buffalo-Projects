"use client";

import { LANGUAGE_COLORS, LANGUAGE_FALLBACK_COLOR } from "@/tokens/languages";

interface Props {
  languages: Record<string, number>;
}

export function LanguageBar({ languages }: Props) {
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
    <div className="space-y-2">
      <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
        BUILDING WITH
      </p>

      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-glass-fill-elevated">
        {top.map(([lang, bytes]) => (
          <div
            key={lang}
            style={{
              backgroundColor: LANGUAGE_COLORS[lang] ?? LANGUAGE_FALLBACK_COLOR,
              minWidth: "2px",
              width: `${(bytes / total) * 100}%`,
            }}
            title={`${lang}: ${((bytes / total) * 100).toFixed(1)}%`}
          />
        ))}
        {otherBytes > 0 && (
          <div
            style={{
              backgroundColor: LANGUAGE_FALLBACK_COLOR,
              minWidth: "2px",
              width: `${(otherBytes / total) * 100}%`,
            }}
            title={`Other: ${((otherBytes / total) * 100).toFixed(1)}%`}
          />
        )}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {top.map(([lang, bytes]) => (
          <span
            key={lang}
            className="inline-flex items-center gap-1.5 text-xs text-foreground-secondary"
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{
                backgroundColor:
                  LANGUAGE_COLORS[lang] ?? LANGUAGE_FALLBACK_COLOR,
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
              style={{ backgroundColor: LANGUAGE_FALLBACK_COLOR }}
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
