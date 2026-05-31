"use client";

import { useState } from "react";

/**
 * Real favicon for a family, derived from its primary sourceUrl, via Google's
 * favicon service (host whitelisted in next.config img-src). Falls back to a
 * monogram tile in the ecosystem hue on error or when no domain can be derived.
 * Plain <img> (not next/image) to avoid image-domain config. Never renders a
 * broken image — the monogram is the guaranteed floor.
 */

function deriveDomain(sourceUrl: string | undefined | null): string | null {
  if (!sourceUrl) {
    return null;
  }
  try {
    const url = new URL(sourceUrl);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function EventLogo({
  sourceUrl,
  monogram,
  hue,
  size = 42,
}: {
  sourceUrl?: string | null;
  monogram: string;
  hue: string;
  size?: number;
}) {
  const domain = deriveDomain(sourceUrl);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const px = `${size}px`;
  const radius = size >= 40 ? "12px" : "10px";

  const monoTile = (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center font-bold tracking-tight text-white ring-1 ring-inset ring-white/20"
      style={{
        width: px,
        height: px,
        borderRadius: radius,
        fontSize: size >= 40 ? "12px" : "11px",
        backgroundImage: `linear-gradient(140deg, ${hue}, ${hue}bb)`,
      }}
    >
      {monogram}
    </span>
  );

  if (!domain || failed) {
    return monoTile;
  }

  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden ring-1 ring-inset ring-white/15"
      style={{
        width: px,
        height: px,
        borderRadius: radius,
        backgroundImage: `linear-gradient(140deg, ${hue}, ${hue}bb)`,
      }}
    >
      {!loaded ? monoTile : null}
      <img
        src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        onLoad={() => setLoaded(true)}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
        style={{ borderRadius: radius }}
      />
    </span>
  );
}
