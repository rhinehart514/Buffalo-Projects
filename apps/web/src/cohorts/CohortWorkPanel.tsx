"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import type { MyCohort } from "./CohortConnections";
import type { CohortWorkInput, CohortWorkView } from "./work";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { clientRequest } from "@/lib/http/clientRequest";

export function CohortChoice({
  value,
  onChange,
  items,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  items: Record<string, string>;
  label: string;
}) {
  return (
    <Field.Root>
      <Field.Label>{label}</Field.Label>
      <Select.Root
        value={value}
        onValueChange={(next) => {
          if (next !== null) {
            onChange(next);
          }
        }}
        items={items}
      >
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              {Object.entries(items).map(([id, name]) => (
                <Select.Item key={id} value={id}>
                  {name}
                </Select.Item>
              ))}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </Field.Root>
  );
}

export function ShareCohortWork({
  cohortId,
  initialTitle = "",
  initialBody = "",
  onSaved,
}: {
  cohortId: string;
  initialTitle?: string;
  initialBody?: string;
  onSaved?: () => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [kind, setKind] = useState<CohortWorkInput["kind"]>("ask");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [id, setId] = useState(() => globalThis.crypto.randomUUID());
  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setNotice(null);
    try {
      await clientRequest(`/api/manage/cohorts/${cohortId}/work`, {
        method: "POST",
        body: JSON.stringify({
          id,
          title,
          body,
          authorName: name,
          kind,
          url: url.trim() || null,
          meetingId: null,
        }),
      });
      setFailed(false);
      setNotice("Shared with this cohort.");
      setId(globalThis.crypto.randomUUID());
      setBody("");
      setTitle("");
      setUrl("");
      onSaved?.();
    } catch (error) {
      setFailed(true);
      setNotice(error instanceof Error ? error.message : "Unable to share.");
    } finally {
      setPending(false);
    }
  }
  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="mt-6 grid max-w-2xl gap-4"
    >
      <p className="text-sm text-foreground-secondary">
        Review exactly what this group can see. Sharing this text does not give
        anyone access to your project. Only share links you intend the group to
        open.
      </p>
      <CohortChoice
        label="What you’re sharing"
        value={kind}
        onChange={(value) => setKind(value as CohortWorkInput["kind"])}
        items={{
          ask: "A question or bottleneck",
          progress: "Progress",
          resource: "A useful resource",
          decision: "A decision or next step",
        }}
      />
      <Field.Root>
        <Field.Label>Your name in this group</Field.Label>
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={120}
          required
        />
      </Field.Root>
      <Field.Root>
        <Field.Label>Title</Field.Label>
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={200}
          required
        />
      </Field.Root>
      <Field.Root>
        <Field.Label>What the group should know</Field.Label>
        <Textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={4}
          maxLength={4000}
          required
        />
      </Field.Root>
      <Field.Root>
        <Field.Label>Optional link</Field.Label>
        <Input
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          maxLength={2048}
        />
      </Field.Root>
      {notice ? (
        <Alert variant={failed ? "destructive" : "success"}>{notice}</Alert>
      ) : null}
      <Button type="submit" status={pending ? "pending" : undefined}>
        Share with this cohort
      </Button>
    </form>
  );
}

export function CohortWorkPanel({
  cohortId,
  readOnly = false,
}: {
  cohortId: string;
  readOnly?: boolean;
}) {
  const [items, setItems] = useState<CohortWorkView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    try {
      const result = await clientRequest<{ data: CohortWorkView[] }>(
        `/api/manage/cohorts/${cohortId}/work`,
      );
      setItems(result.data);
      setError(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load shared work.",
      );
    }
  }, [cohortId]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <section
      className="my-8 border-b border-border pb-8"
      aria-labelledby="cohort-work-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="cohort-work-heading" className="text-2xl font-semibold">
          Work between sessions
        </h2>
        {!readOnly ? (
          <Button variant="secondary" onClick={() => setOpen(!open)}>
            {open ? "Close form" : "Bring something to the group"}
          </Button>
        ) : null}
      </div>
      <p className="mt-3 max-w-2xl text-foreground-secondary">
        Bring a bottleneck, show progress, or leave a useful next step. Posting
        is optional. This material stays inside the group.
      </p>
      {open && !readOnly ? (
        <ShareCohortWork cohortId={cohortId} onSaved={() => void load()} />
      ) : null}
      {error ? (
        <Alert variant="destructive" className="mt-4">
          {error}
          <Button variant="link" onClick={() => void load()}>
            Retry
          </Button>
        </Alert>
      ) : null}
      <ul className="mt-6 divide-y divide-border">
        {items.map((item) => (
          <li key={item.id} className="py-6">
            <p className="text-sm text-foreground-secondary">
              {item.authorName} · {item.kind} ·{" "}
              {new Date(item.createdAt).toLocaleDateString()}
            </p>
            <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
            <p className="mt-3 whitespace-pre-wrap break-words">{item.body}</p>
            {item.url ? (
              <a
                className="mt-3 inline-block break-all underline underline-offset-4"
                href={item.url}
                target="_blank"
                rel="noreferrer"
              >
                Open shared link
              </a>
            ) : null}
            {item.canWithdraw ? (
              <Button
                variant="link"
                className="mt-3"
                onClick={() => {
                  void clientRequest(
                    `/api/manage/cohorts/${cohortId}/work?id=${item.id}`,
                    { method: "DELETE" },
                  )
                    .then(load)
                    .catch((cause: Error) => setError(cause.message));
                }}
              >
                Withdraw my contribution
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {!items.length && !error ? (
        <p className="mt-4 text-sm text-foreground-secondary">
          Nothing shared yet. The next useful question is enough.
        </p>
      ) : null}
    </section>
  );
}

export function ProjectCohortShare({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  const [open, setOpen] = useState(false);
  const [cohorts, setCohorts] = useState<MyCohort[]>([]);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) {
      return;
    }
    void clientRequest<{ data: MyCohort[] }>("/api/manage/cohorts")
      .then((result: { data: MyCohort[] }) => {
        setCohorts(
          result.data.filter((item) => item.cohort.lifecycle !== "closed"),
        );
      })
      .catch((cause: Error) => setError(cause.message));
  }, [open]);
  return (
    <section className="my-6">
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger render={<Button variant="secondary" />}>
          Bring this to a cohort
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/40" />
          <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-3rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-card border border-border bg-card p-6">
            <div className="mb-6 flex items-center justify-between gap-4">
              <Dialog.Title className="text-2xl font-semibold">
                Bring this to a cohort
              </Dialog.Title>
              <Dialog.Close
                render={
                  <Button
                    variant="ghost"
                    className="shrink-0 whitespace-nowrap"
                  />
                }
              >
                Close
              </Dialog.Close>
            </div>
            <Dialog.Description className="mb-4 text-foreground-secondary">
              Choose a group, then review the exact material you want to share.
            </Dialog.Description>
            {error ? <Alert variant="destructive">{error}</Alert> : null}
            {cohorts.length ? (
              <CohortChoice
                label="Choose your group"
                value={selected}
                onChange={setSelected}
                items={{
                  "": "Choose a cohort",
                  ...Object.fromEntries(
                    cohorts.map(({ cohort }) => [cohort.id, cohort.name]),
                  ),
                }}
              />
            ) : (
              <p>
                Your active groups will appear here.{" "}
                <a className="underline" href="/manage/cohorts">
                  Open your cohorts
                </a>
                .
              </p>
            )}
            {selected ? (
              <ShareCohortWork
                key={selected}
                cohortId={selected}
                initialTitle={title}
                initialBody={body}
              />
            ) : null}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}

export function CohortOutcome({ cohortId }: { cohortId: string }) {
  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<
    Array<{ id: string; title: string }>
  >([]);
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [next, setNext] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [operationId, setOperationId] = useState(() =>
    globalThis.crypto.randomUUID(),
  );
  useEffect(() => {
    if (open) {
      void clientRequest<{ projects: Array<{ id: string; title: string }> }>(
        "/api/builder/projects",
      )
        .then((result: { projects: Array<{ id: string; title: string }> }) =>
          setProjects(result.projects),
        )
        .catch(() =>
          setNotice(
            "Add a builder profile on Home to keep your own project work.",
          ),
        );
    }
  }, [open]);
  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await clientRequest("/api/builder/work-entries", {
        method: "POST",
        body: JSON.stringify({
          title,
          annotation: next,
          projectId: projectId || undefined,
          visibility: "private",
          operationId: `cohort:${cohortId}:${operationId}`,
        }),
      });
      setTitle("");
      setNext("");
      setOperationId(globalThis.crypto.randomUUID());
      setNotice(
        "Saved to your private work log. Your group cannot see this entry.",
      );
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Unable to save.");
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="my-8 border-b border-border pb-8">
      <h2 className="text-2xl font-semibold">Keep what changed</h2>
      <p className="mt-3 text-foreground-secondary">
        When a conversation changes your next step, keep your own decision with
        your work.
      </p>
      <Button
        variant="secondary"
        className="mt-4"
        onClick={() => setOpen(!open)}
      >
        {open ? "Close note" : "Keep a private next step"}
      </Button>
      {open ? (
        <form
          className="mt-4 grid max-w-2xl gap-4"
          onSubmit={(event) => void save(event)}
        >
          <CohortChoice
            label="Where to keep it"
            value={projectId}
            onChange={setProjectId}
            items={{
              "": "My work log",
              ...Object.fromEntries(
                projects.map((project) => [project.id, project.title]),
              ),
            }}
          />
          <Field.Root>
            <Field.Label>What changed?</Field.Label>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              required
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>Your decision or next step</Field.Label>
            <Textarea
              value={next}
              onChange={(event) => setNext(event.target.value)}
              rows={3}
              maxLength={4000}
              required
            />
          </Field.Root>
          {notice ? <p role="status">{notice}</p> : null}
          <Button type="submit" status={pending ? "pending" : undefined}>
            Save privately
          </Button>
        </form>
      ) : null}
    </section>
  );
}
