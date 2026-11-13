"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import { Badge } from "@/components/ui/Badge";
import { clientRequest } from "@/lib/http/clientRequest";
import { shownSkillSchema, type ShownSkill } from "@/projects/skills";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

const packetSchema = z.object({ shownSkills: z.array(shownSkillSchema) });
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/New_York",
});

/** All audience and source checks happen on the server before reaching this tile. */
export function ShownSkillsTile({
  skills,
  handle,
  token,
  preview = false,
  headingLevel = 2,
}: {
  skills: readonly ShownSkill[];
  handle: string;
  token?: string;
  preview?: boolean;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const uid = useAuthStore((state) => state.user?.uid);
  const [readerSkills, setReaderSkills] = useState<{
    uid: string;
    handle: string;
    token: string | undefined;
    skills: ShownSkill[];
  } | null>(null);
  useEffect(() => {
    if (!uid || preview) {
      return;
    }
    const controller = new AbortController();
    void (async () => {
      try {
        const packet = await clientRequest<unknown>(
          `/b/${encodeURIComponent(handle)}/json${token ? `?token=${encodeURIComponent(token)}` : ""}`,
          { signal: controller.signal, cache: "no-store" },
        );
        const parsed = packetSchema.parse(packet);
        if (!controller.signal.aborted) {
          setReaderSkills({ uid, handle, token, skills: parsed.shownSkills });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          logger.warn("[profile] personalized shown skills unavailable", error);
        }
      }
    })();
    return () => controller.abort();
  }, [uid, handle, token, preview]);
  const visible =
    !preview &&
    readerSkills &&
    readerSkills.uid === uid &&
    readerSkills.handle === handle &&
    readerSkills.token === token
      ? readerSkills.skills
      : skills;
  if (visible.length === 0) {
    return null;
  }
  return (
    <section
      aria-labelledby="shown-skills-heading"
      className="border-t border-border pt-8"
    >
      <Heading
        id="shown-skills-heading"
        className="text-sm font-medium text-foreground"
      >
        Shown in the work
      </Heading>
      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        {visible.map((skill) => (
          <article
            key={skill.skill}
            aria-label={`${skill.label}, ${skill.strength}`}
            className="min-w-0"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-medium text-foreground">{skill.label}</h3>
              <Badge>
                {skill.strength === "vouched" ? "Vouched" : "Shown"}
              </Badge>
            </div>
            {skill.evidence.map((line) => (
              <figure
                key={`${line.entryId}:${line.field}:${line.start}`}
                className="mt-3"
              >
                <blockquote className="break-words text-sm text-foreground-secondary">
                  “{line.line}”
                </blockquote>
                <figcaption className="mt-1 text-xs text-foreground-tertiary">
                  <time dateTime={line.occurredAt}>
                    {dateFormat.format(new Date(line.occurredAt))}
                  </time>
                </figcaption>
              </figure>
            ))}
            {skill.vouches.map((vouch) => (
              <figure
                key={vouch.vouchId}
                className="mt-3 text-sm text-foreground-secondary"
              >
                <blockquote>“{vouch.quote}”</blockquote>
                <figcaption>
                  {vouch.authorName}
                  {vouch.authorRole ? `, ${vouch.authorRole}` : ""}
                </figcaption>
              </figure>
            ))}
          </article>
        ))}
      </div>
    </section>
  );
}
