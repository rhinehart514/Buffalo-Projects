"use client";

import { useEffect, useState } from "react";

import { Button, Card, CardMeta } from "@/components/ui-next";

interface Props {
  builderUid: string;
  draftCount: number;
}

/**
 * Owner-only empty state for the Journey section when the builder has no
 * published milestones, work entries, or GitHub activity yet. Visitors see
 * nothing — the section collapses so the page feels intentional, not
 * unfinished. The copy nudges the owner toward the next concrete action,
 * which depends on whether they already have draft projects.
 */
export function ProofPageJourneyOwnerEmpty({ builderUid, draftCount }: Props) {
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

  const hasDrafts = draftCount > 0;
  const draftNoun = draftCount === 1 ? "draft project" : "draft projects";
  const title = hasDrafts
    ? `Publish a project to fill this page.`
    : "Your proof page is ready. Start with what you built.";
  const description = hasDrafts
    ? `You have ${draftCount} ${draftNoun} in your workspace. Publishing one fills this page with shipped work, milestones, and a link you can send.`
    : "Drop a repo, a live URL, or a description in your workspace. Buffalo will structure it into a sendable proof page.";
  const actionLabel = hasDrafts ? "Open workspace" : "Add your first project";
  const actionHref = hasDrafts ? "/app" : "/app/projects/new";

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
