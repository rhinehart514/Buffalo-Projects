"use client";

import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardLink,
  CardMeta,
  CardTitle,
} from "@/components/ui-next";
import { ExternalLink } from "@/icons";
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
        <CardLink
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
          className="h-full"
        >
          <CardHeader className="mb-3">
            <CardMeta>Supporting source</CardMeta>
            <CardTitle as="h3" className="text-sm">
              {evidenceLabel(url)}
            </CardTitle>
          </CardHeader>
          <CardContent className="gap-0">
            <CardDescription className="truncate text-xs leading-5">
              {url}
            </CardDescription>
          </CardContent>
          <CardFooter className="mt-4 justify-between">
            <CardMeta className="normal-case tracking-normal">
              Open source
            </CardMeta>
            <ExternalLink
              aria-hidden
              className="size-3.5 text-foreground-secondary transition-colors group-hover/card:text-foreground"
              strokeWidth={1.5}
            />
          </CardFooter>
        </CardLink>
      ))}
    </div>
  );
}
