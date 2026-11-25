"use client";

import { useCallback, useEffect, useId, useState } from "react";

import {
  organizationEngagements,
  readEngagements,
  sendEngagement,
  type EngagementMove,
} from "./engagementClient";
import { EngagementRows } from "./EngagementRows";
import instrument from "./Instrument.module.css";
import { Line } from "./OfferingComposer";
import { useOrganizationTeam } from "./OrganizationTeam";
import t from "./OrganizationTeam.module.css";

import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ClientRequestError } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import {
  engagementRoleLabels,
  engagementRoleSchema,
  engagementRoles,
  type EngagementRole,
  type EngagementView,
} from "@/projectEngagements/contracts";

/**
 * An Organization's engagements with Projects, answered by its team on its
 * page: a builder's request waits here for Confirm or Decline; delivered work
 * waits for Accept or a note on what should change; either side can post an
 * update, end it, or take a credit back. The team can also connect a project
 * itself. A credit shows on both pages only while both sides keep it. Visitors
 * see none of this.
 */
export function TeamCredits() {
  const team = useOrganizationTeam();
  const [views, setViews] = useState<readonly EngagementView[] | null>(null);
  const [connecting, setConnecting] = useState(false);
  const headingId = useId();
  const organizationId = team?.organizationId ?? null;
  const read = useCallback(async () => {
    if (!organizationId) {
      return;
    }
    try {
      setViews(await readEngagements(organizationEngagements(organizationId)));
    } catch {
      // Engagements are additive: the page reads the same without them.
      setViews([]);
    }
  }, [organizationId]);
  useEffect(() => {
    void read();
  }, [read]);

  if (!team || views === null) {
    return null;
  }
  const waiting = views.filter(
    (view) => view.state === "proposed" && view.proposal.side === "project",
  ).length;
  const send = (command: EngagementMove) =>
    sendEngagement(organizationEngagements(team.organizationId), command);
  return (
    <section
      data-instrument=""
      aria-labelledby={headingId}
      className={cn(instrument["screen"], t["layer"], t["plate"])}
    >
      <div className={t["plateHead"]}>
        <h2 id={headingId} className={t["plateTitle"]}>
          {waiting > 0
            ? waiting === 1
              ? "1 builder says they worked with you"
              : `${waiting} builders say they worked with you`
            : "Projects you took part in"}
        </h2>
        <p className={t["plateNote"]}>
          A credit shows on both pages only while you both keep it
        </p>
      </div>
      <EngagementRows
        views={views}
        send={send}
        onChanged={() => {
          void read();
        }}
        empty="No project names you yet. When a builder says they worked with you, it waits here for your word."
      />
      <div>
        <Button
          variant="move-quiet"
          disabled={!team.record.verified}
          onClick={() => setConnecting(true)}
        >
          Connect a project
        </Button>
      </div>
      {connecting ? (
        <ConnectProjectSheet
          organizationId={team.organizationId}
          organizationName={team.organizationName}
          onSent={() => {
            say({
              text: "Sent. The project’s people see it, and it shows only if they confirm.",
              irreversible: true,
            });
            void read();
          }}
          onClose={() => setConnecting(false)}
        />
      ) : null}
    </section>
  );
}

/** Proposing a project opens a sheet; the builder confirms before anything shows. */
function ConnectProjectSheet({
  organizationId,
  organizationName,
  onSent,
  onClose,
}: {
  organizationId: string;
  organizationName: string;
  onSent: () => void;
  onClose: () => void;
}) {
  const [projectUrl, setProjectUrl] = useState("");
  const [role, setRole] = useState<EngagementRole>("user");
  const [message, setMessage] = useState("");
  const [showCredit, setShowCredit] = useState(true);
  const [gap, setGap] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function submit() {
    if (!projectUrl.trim()) {
      setGap("Paste the link to a public project page.");
      return;
    }
    setGap(null);
    setWorking(true);
    setFailed(null);
    try {
      await sendEngagement(
        organizationEngagements(organizationId),
        {
          action: "propose",
          projectUrl: projectUrl.trim(),
          role,
          message: message.trim(),
          showCredit,
        },
        "That didn’t send. Nothing changed.",
      );
      onSent();
      onClose();
    } catch (failure) {
      setFailed(
        failure instanceof ClientRequestError
          ? failure.message
          : "That didn’t send. Nothing changed.",
      );
    } finally {
      setWorking(false);
    }
  }

  return (
    <Sheet title="Connect a project" locked={working} onClose={onClose}>
      <form
        className={sheet["composer"]}
        noValidate
        aria-label="Connect a project"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className={sheet["body"]}>
          <Line label="The project" problem={gap}>
            <Input
              variant="surface"
              className={sheet["text"]}
              aria-label="Link to the project page"
              aria-invalid={Boolean(gap)}
              autoComplete="off"
              placeholder="https://buffaloprojects.com/b/…"
              value={projectUrl}
              onChange={(event) => setProjectUrl(event.target.value)}
            />
          </Line>
          <Line label="How you took part">
            <NativeSelect
              className={sheet["text"]}
              aria-label="How you took part"
              value={role}
              onChange={(event) =>
                setRole(engagementRoleSchema.parse(event.target.value))
              }
            >
              {engagementRoles.map((value) => (
                <option key={value} value={value}>
                  {engagementRoleLabels[value]} {organizationName}
                </option>
              ))}
            </NativeSelect>
          </Line>
          <Line
            label="A note to them"
            aside={<span className={sheet["readBack"]}>optional</span>}
          >
            <Textarea
              className={sheet["text"]}
              aria-label="A note to them"
              rows={3}
              maxLength={1000}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </Line>
          <Checkbox
            checked={showCredit}
            onCheckedChange={setShowCredit}
            label="Show this on the project and on our page once they agree"
          />
          {failed ? (
            <p role="alert" className={sheet["failed"]}>
              {failed}
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Only the project’s people see this until they confirm.
          </p>
          <Button variant="move-quiet" disabled={working} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="move"
            type="submit"
            working={working ? "Sending" : undefined}
          >
            Ask them to confirm
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
