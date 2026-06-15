"use client";

import { useEffect, useState } from "react";

import { Button, Card, CardMeta } from "@/components/ui-next";

interface Props {
  builderUid: string;
  draftCount: number;
  /** Projects already visible on this page — changes which nudge applies. */
  publishedProjectCount?: number;
}

/**
 * Owner-only empty state for the Journey section when the builder has no
 * published milestones or work entries yet. Visitors see nothing — the
 * section collapses so the page feels intentional, not unfinished. The copy
 * nudges the owner toward ONE next concrete action, picked from where they
 * actually are: nothing yet → add work; drafts only → publish one; published
 * but no timeline → log an update.
 */
export function ProofPageJourneyOwnerEmpty({
  builderUid,
  draftCount,
  publishedProjectCount = 0,
}: Props) {
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    import("firebase/auth")
      .then(({ getAuth, onAuthStateChanged }) => {
        const auth = getAuth();
        const unsub = onAuthStateChanged(auth, (user) => {
          setIsOwner(user?.uid === builderUid);
        });
        return unsub;
      })
      .catch(() => {
        // Firebase not initialized
      });
  }, [builderUid]);

  if (!isOwner) {
    return null;
  }

  const hasPublished = publishedProjectCount > 0;
  const hasDrafts = draftCount > 0;
  const draftNoun = draftCount === 1 ? "draft project" : "draft projects";

  let title: string;
  let description: string;
  let actionLabel: string;
  let actionHref: string;
  if (hasPublished) {
    // A project is live but the timeline is empty — the page reads static.
    title = "Log what changed this week.";
    description =
      "Your project is live, but the timeline is empty. Each update you log keeps your work in front of Buffalo mentors, founders, and recruiters — and routes you to opportunities as you ship.";
    actionLabel = "Log an update";
    actionHref = "/app";
  } else if (hasDrafts) {
    title = "Publish a project to get seen in Buffalo.";
    description = `You have ${draftCount} ${draftNoun} in your workspace. Publishing one puts your shipped work in front of Buffalo mentors, founders, and recruiters — and starts matching you to real Buffalo opportunities.`;
    actionLabel = "Open workspace";
    actionHref = "/app";
  } else {
    title = "Publish your first project to get seen in Buffalo.";
    description =
      "Drop a repo, a live URL, or a description in your workspace. Buffalo Projects turns it into a page that puts you in front of the Buffalo builder community — mentors, founders, recruiters — and matches you to real opportunities.";
    actionLabel = "Add your first project";
    actionHref = "/app/projects/new";
  }

  return (
    <Card variant="panel" padding="md" className="border-dashed sm:p-6">
      <div className="flex flex-col gap-4">
        <CardMeta className="text-foreground-tertiary">
          You&rsquo;re the only one seeing this
        </CardMeta>
        <div>
          <h2 className="text-[20px] font-semibold text-foreground sm:text-[22px]">
            {title}
          </h2>
          <p className="mt-3 text-[14px] leading-6 text-foreground-secondary">
            {description}
          </p>
        </div>
        <div>
          <Button asChild size="sm" variant="primary">
            <a href={actionHref}>{actionLabel}</a>
          </Button>
        </div>
      </div>
    </Card>
  );
}
