import Link from "next/link";

import { ActivityHeatmapWrapper } from "../ActivityHeatmapWrapper";
import {
  AnimatedMilestoneCard,
  AnimatedMilestoneList,
} from "../AnimatedMilestones";
import { ScrollReveal } from "../ScrollReveal";

import { WEEK_PROMPTS } from "@/types/accelerator";
import type { Builder, WeeklyMilestone } from "@/types/accelerator";

function safeHostname(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

function isImageUrl(url: string): boolean {
  const lower = url.toLowerCase();
  // Check for common image extensions or Firebase Storage URLs
  return (
    /\.(jpg|jpeg|png|webp|gif)(\?|$)/.test(lower) ||
    lower.includes("firebasestorage.googleapis.com")
  );
}

interface Props {
  builder: Builder;
  milestones: WeeklyMilestone[];
  handle: string;
  commitActivity?: number[];
}

export function ProofPageJourney({
  builder,
  milestones,
  handle,
  commitActivity,
}: Props) {
  const isSolo = builder.mode === "solo";

  return (
    <ScrollReveal>
      <div id="journey" className="space-y-4">
        <div className="flex items-center justify-between mb-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            THE JOURNEY
          </p>
          <Link
            href={`/b/${handle}/project`}
            className="text-xs text-primary/60 hover:text-primary transition-colors"
          >
            View full project &rarr;
          </Link>
        </div>

        <ActivityHeatmapWrapper
          milestones={milestones.map((m) => ({
            week: m.week,
            submittedAt:
              m.submittedAt instanceof Date
                ? m.submittedAt
                : new Date(m.submittedAt as unknown as string),
          }))}
          commitActivity={commitActivity}
        />

        {milestones.length > 0 ? (
          <AnimatedMilestoneList>
            {milestones
              .sort((a, b) => a.week - b.week)
              .map((m) => {
                const weekPrompt =
                  WEEK_PROMPTS[m.week]?.[builder.track] ?? null;
                return (
                  <AnimatedMilestoneCard key={m.id}>
                    <div className="rounded-lg border border-border bg-card p-4 mb-3 space-y-2">
                      {/* Week label + curriculum title */}
                      <div className="space-y-0.5">
                        <p className="text-xs font-mono text-primary/50 uppercase">
                          {isSolo ? `Update ${m.week}` : `Week ${m.week}`}
                          {weekPrompt && (
                            <span className="text-foreground/30 normal-case ml-2">
                              · {weekPrompt.title}
                            </span>
                          )}
                        </p>
                        {m.submittedAt && (
                          <span className="text-[10px] text-foreground/30 block">
                            {(() => {
                              try {
                                const d =
                                  m.submittedAt instanceof Date
                                    ? m.submittedAt
                                    : new Date(
                                        m.submittedAt as unknown as string,
                                      );
                                return isNaN(d.getTime())
                                  ? ""
                                  : d.toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                    });
                              } catch {
                                return "";
                              }
                            })()}
                          </span>
                        )}
                      </div>

                      {/* Shipped */}
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase">
                          Shipped
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {m.shipped}
                        </p>
                      </div>

                      {/* Learned */}
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase">
                          Learned
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {m.learned}
                        </p>
                      </div>

                      {/* Next */}
                      {m.next && (
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase">
                            Next
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {m.next}
                          </p>
                        </div>
                      )}

                      {/* Photos — inline grid */}
                      {m.photos && m.photos.length > 0 && (
                        <div className="grid grid-cols-3 gap-1.5 pt-1">
                          {m.photos.map((url, idx) => (
                            <div
                              key={`${m.id}-photo-${idx}`}
                              className="aspect-square rounded-md overflow-hidden"
                            >
                              <img
                                src={url}
                                alt={`Evidence photo ${idx + 1}`}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Evidence links — detect images inline */}
                      {m.evidenceLinks && m.evidenceLinks.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          {/* Render image URLs as inline images */}
                          {m.evidenceLinks.filter(isImageUrl).length > 0 && (
                            <div className="grid grid-cols-3 gap-1.5">
                              {m.evidenceLinks
                                .filter(isImageUrl)
                                .map((url, idx) => (
                                  <div
                                    key={`${m.id}-img-${idx}`}
                                    className="aspect-square rounded-md overflow-hidden"
                                  >
                                    <img
                                      src={url}
                                      alt={`Evidence ${idx + 1}`}
                                      className="w-full h-full object-cover"
                                      loading="lazy"
                                    />
                                  </div>
                                ))}
                            </div>
                          )}

                          {/* Non-image links as pills */}
                          <div className="flex flex-wrap gap-2">
                            {[...new Set(m.evidenceLinks)]
                              .filter((url) => !isImageUrl(url))
                              .map((url, idx) => {
                                const host = safeHostname(url);
                                if (!host) {
                                  return null;
                                }
                                return (
                                  <a
                                    key={`${m.id}-evidence-${idx}`}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/20 px-2.5 py-0.5 text-[10px] text-primary/70 hover:text-primary transition-colors"
                                  >
                                    {host} ↗
                                  </a>
                                );
                              })}
                          </div>
                        </div>
                      )}
                    </div>
                  </AnimatedMilestoneCard>
                );
              })}
          </AnimatedMilestoneList>
        ) : (
          <div className="rounded-lg border border-dashed border-border bg-card p-6 text-center">
            <p className="text-sm text-muted-foreground">
              {builder.name} is just getting started.
            </p>
            <p className="mt-1 text-xs text-foreground/30">
              Milestones will appear here as they ship.
            </p>
          </div>
        )}
      </div>
    </ScrollReveal>
  );
}
