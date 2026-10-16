"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { inboxAddress } from "@/inbox/contracts";

/**
 * The organization's Buffalo Inbox address. Newsletters sent to it reach the
 * admin review queue; approved public events are credited to the organization.
 */
export function OrganizationInbox({ slug }: { readonly slug: string }) {
  const address = inboxAddress(slug);
  const [notice, setNotice] = useState<string | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setNotice("Address copied.");
    } catch {
      setNotice("Copy is unavailable. Select the address and copy it.");
    }
  }

  return (
    <Card variant="panel" padding="lg">
      <p className="eyebrow-strong">Events</p>
      <h2 className="mt-2 text-xl font-semibold text-foreground">
        Your Buffalo Inbox address
      </h2>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground-secondary">
        Add this address to your newsletter list. Your public events land on
        Buffalo Projects, credited to you, after a quick review.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <code className="min-w-0 break-all rounded-card border border-border px-3 py-2 text-sm text-foreground">
          {address}
        </code>
        <Button type="button" variant="secondary" onClick={() => void copy()}>
          Copy address
        </Button>
      </div>
      <ul className="mt-4 grid max-w-2xl list-disc gap-1 pl-5 text-sm leading-6 text-foreground-secondary">
        <li>
          Subscribe it like any reader, or forward a single event email to it.
        </li>
        <li>
          Only events open to the public are listed, each linking back to you.
        </li>
        <li>Private or members-only events are skipped.</li>
        <li>
          Want it to stop? Unsubscribe the address, or contact us, and we stop
          right away.
        </li>
      </ul>
      {notice ? (
        <p className="mt-3 text-sm text-foreground-secondary" role="status">
          {notice}
        </p>
      ) : null}
    </Card>
  );
}
