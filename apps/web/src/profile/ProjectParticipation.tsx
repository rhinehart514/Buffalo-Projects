"use client";

import { useCallback, useEffect, useState } from "react";

import {
  BUILDER_ENGAGEMENTS,
  readEngagements,
  sendEngagement,
  type EngagementMove,
} from "./engagementClient";
import { EngagementRows } from "./EngagementRows";
import styles from "./Instrument.module.css";
import { Line } from "./OfferingComposer";
import local from "./ProjectAsks.module.css";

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
  engagementRoleSchema,
  engagementRoleLabels,
  type EngagementRole,
  type EngagementView,
} from "@/projectEngagements/contracts";
import { useAuthStore } from "@/stores/authStore";

/** What the owner can say a person was to the work. */
const NAMED_ROLES: readonly { role: EngagementRole; words: string }[] = [
  { role: "contributor", words: "Helped make the work" },
  { role: "requester", words: "Asked for the work" },
  { role: "host", words: "Gave space, equipment, a program or money" },
  { role: "user", words: "Uses what it made" },
  { role: "attester", words: "Can confirm it happened" },
];

/** A pasted ask link or a bare id: the last thing after /asks/. */
export function askIdFrom(value: string): string | null {
  const trimmed = value.trim();
  const found = /\/asks\/([^/?#\s]+)/u.exec(trimmed);
  const id = found?.[1] ?? (/^[^/\s]+$/u.test(trimmed) ? trimmed : null);
  return id && id.length <= 200 ? decodeURIComponent(id) : null;
}

/**
 * Who took part in a project, kept where its owner already looks at it. Each
 * line is agreed by both sides before it shows anywhere, and either can take
 * it back. A person can also ask to be credited from a public ask on the
 * project's page; those arrive here to confirm.
 */
export function ProjectParticipationSection({
  projectId,
  ownerId: storageOwnerId,
  isPublic,
}: {
  /** The Work Project the engagements belong to. */
  projectId: string;
  /** Whose collection holds it, when the reader co-owns it rather than started it. */
  ownerId?: string;
  /** Only a public project can show a credit. */
  isPublic: boolean;
}) {
  const [views, setViews] = useState<EngagementView[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [naming, setNaming] = useState(false);
  const signedIn = useAuthStore((state) => state.user?.uid ?? null);
  const ownerId = storageOwnerId ?? signedIn;

  const read = useCallback(async () => {
    try {
      const all = await readEngagements(
        storageOwnerId
          ? `${BUILDER_ENGAGEMENTS}?ownerId=${encodeURIComponent(storageOwnerId)}&projectId=${encodeURIComponent(projectId)}`
          : BUILDER_ENGAGEMENTS,
      );
      setViews(all.filter((view) => view.projectId === projectId));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [projectId, storageOwnerId]);
  useEffect(() => {
    void read();
  }, [read]);

  if (failed) {
    return (
      <p className={styles["muted"]} role="status">
        Couldn’t load who took part. Reload to try again.
      </p>
    );
  }
  if (!views) {
    return null;
  }
  const send = (command: EngagementMove) =>
    sendEngagement(BUILDER_ENGAGEMENTS, command);
  const sheet =
    naming && ownerId ? (
      <NameSomeoneSheet
        project={{ ownerId, projectId }}
        onSent={() => {
          say({
            text: "Sent. They see it, and it shows only if they confirm.",
            irreversible: true,
          });
          void read();
        }}
        onClose={() => setNaming(false)}
      />
    ) : null;
  const nameSomeone = (
    <Button
      variant="move-quiet"
      size={views.length === 0 ? "sm" : "md"}
      disabled={!ownerId}
      onClick={() => setNaming(true)}
    >
      Name someone
    </Button>
  );
  if (views.length === 0) {
    return (
      <section className={local["oneLine"]} aria-label="Who took part">
        <h2 className={local["title"]}>Who took part</h2>
        <span className={styles["label"]}>
          Nobody yet. It shows once you both say yes.
        </span>
        {nameSomeone}
        {sheet}
      </section>
    );
  }
  return (
    <section className={styles["section"]} aria-label="Who took part">
      <div className={styles["sectionHead"]}>
        <h2 className={local["title"]}>Who took part</h2>
        <span className={styles["label"]}>
          {isPublic ? "Shows once both sides agree" : "Private until public"}
        </span>
      </div>
      <EngagementRows views={views} send={send} onChanged={() => void read()} />
      <div className={local["moves"]}>{nameSomeone}</div>
      {sheet}
    </section>
  );
}

/** Naming a person opens a sheet; nothing shows until they confirm. */
function NameSomeoneSheet({
  project,
  onSent,
  onClose,
}: {
  project: { ownerId: string; projectId: string };
  onSent: () => void;
  onClose: () => void;
}) {
  const [handle, setHandle] = useState("");
  const [role, setRole] = useState<EngagementRole>("contributor");
  const [ask, setAsk] = useState("");
  const [message, setMessage] = useState("");
  const [showCredit, setShowCredit] = useState(true);
  const [gap, setGap] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  async function submit() {
    const briefId = role === "requester" ? askIdFrom(ask) : null;
    if (!handle.trim()) {
      setGap("Their handle is the part after /b/ on their page.");
      return;
    }
    if (role === "requester" && !briefId) {
      setGap("Paste the link to the need they published.");
      return;
    }
    setGap(null);
    setWorking(true);
    setFailed(null);
    try {
      await sendEngagement(
        BUILDER_ENGAGEMENTS,
        {
          action: "propose",
          party: { kind: "builder", handle: handle.trim() },
          project,
          role,
          briefId,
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
    <Sheet title="Name someone" locked={working} onClose={onClose}>
      <form
        className={sheet["composer"]}
        noValidate
        aria-label="Name someone"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className={sheet["body"]}>
          <Line label="Who" problem={gap}>
            <Input
              variant="surface"
              className={sheet["text"]}
              aria-label="Their handle"
              aria-invalid={Boolean(gap)}
              maxLength={100}
              autoComplete="off"
              placeholder="dan-reyes"
              value={handle}
              onChange={(event) => setHandle(event.target.value)}
            />
          </Line>
          <Line label="What they were to it">
            <NativeSelect
              className={sheet["text"]}
              aria-label="What they were to the project"
              value={role}
              onChange={(event) =>
                setRole(engagementRoleSchema.parse(event.target.value))
              }
            >
              {NAMED_ROLES.map(({ role: value, words }) => (
                <option key={value} value={value}>
                  {engagementRoleLabels[value]}: {words}
                </option>
              ))}
            </NativeSelect>
          </Line>
          {role === "requester" ? (
            <Line
              label="The need they published"
              aside={
                <span className={sheet["readBack"]}>
                  Built for someone only answers what they asked for
                </span>
              }
            >
              <Input
                variant="surface"
                className={sheet["text"]}
                aria-label="Link to the need they published"
                autoComplete="off"
                placeholder="https://buffaloprojects.com/asks/…"
                value={ask}
                onChange={(event) => setAsk(event.target.value)}
              />
            </Line>
          ) : null}
          <Line
            label="A note to them"
            aside={<span className={sheet["readBack"]}>optional</span>}
          >
            <Textarea
              className={cn(sheet["text"], local["tall"])}
              aria-label="A note to them"
              rows={3}
              maxLength={1000}
              placeholder="What they did, so they recognize it"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </Line>
          <Checkbox
            checked={showCredit}
            onCheckedChange={setShowCredit}
            label="Show this on my project and their page once they agree. The project must also be public."
          />
          {failed ? (
            <p role="alert" className={sheet["failed"]}>
              {failed}
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Only they see this until they confirm.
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
