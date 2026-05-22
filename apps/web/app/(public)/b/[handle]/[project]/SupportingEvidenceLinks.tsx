"use client";

import { trackClick } from "@/lib/trackClick";

interface Props {
  urls: string[];
  handle: string;
  projectId: string;
  projectTitle: string;
}

function evidenceLabel(value: string) {
  try {
    const url = new URL(value);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

export function SupportingEvidenceLinks({
  urls,
  handle,
  projectId,
  projectTitle,
}: Props) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {urls.map((url, index) => (
        <a
          key={`${url}-${index}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackClick({
              type: "supporting",
              handle,
              projectId,
              projectTitle,
              targetUrl: url,
            })
          }
          className="group rounded-card border border-border bg-background px-4 py-4 transition-colors hover:border-border-hover hover:bg-card"
        >
          <p className="text-sm font-medium text-foreground">
            {evidenceLabel(url)}
          </p>
          <p className="mt-2 truncate text-xs text-foreground-secondary">
            {url}
          </p>
        </a>
      ))}
    </div>
  );
}
