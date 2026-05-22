"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, type ReactNode } from "react";
import { toast } from "sonner";

import {
  Button,
  Card,
  CardContent,
  Input,
  PageHeader,
  PageShell,
  Select,
  Surface,
  Textarea,
} from "@/components/ui-next";
import { labelForSource } from "@/services/programParserService";
import {
  PROGRAM_CATEGORIES,
  PROGRAM_CATEGORY_LABELS,
  type ProgramCategory,
  type ProgramDraft,
} from "@/types/program";

const SAMPLE_URLS = [
  { label: "Lu.ma event", value: "https://lu.ma/" },
  { label: "Eventbrite", value: "https://www.eventbrite.com/" },
  { label: "Linktree", value: "https://linktr.ee/" },
];

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

interface DraftState extends ProgramDraft {
  // ensure these are always defined for inputs
  summary: string;
}

export function NewProgramScreen() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const handleParse = useCallback(async () => {
    const trimmed = url.trim();
    if (!trimmed) {
      toast.error("Paste a URL first");
      return;
    }
    setParsing(true);
    setDraft(null);
    setWarnings([]);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/programs/parse", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: trimmed }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error || "Couldn't parse that URL");
        return;
      }
      const data = (await res.json()) as {
        draft: ProgramDraft;
        warnings: string[];
      };
      setDraft({
        ...data.draft,
        summary: data.draft.summary ?? "",
      });
      setWarnings(data.warnings ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error");
    } finally {
      setParsing(false);
    }
  }, [url]);

  const handlePublish = useCallback(async () => {
    if (!draft) {
      return;
    }
    if (draft.title.trim().length < 2) {
      toast.error("Title is required");
      return;
    }
    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/programs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(draft),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error || "Couldn't post that program");
        return;
      }
      const data = (await res.json()) as {
        program: { id: string };
      };
      toast.success("Posted");
      router.push(`/programs/${data.program.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error");
    } finally {
      setSubmitting(false);
    }
  }, [draft, router]);

  const sourceLabel = draft ? labelForSource(draft.source) : "";

  return (
    <PageShell contentClassName="max-w-[760px] pb-24">
      <PageHeader
        eyebrow="Programs"
        title="Post a program"
        description="Paste a URL. Buffalo extracts the canonical shape — title, dates, host, location, category. Free, agent-readable."
      />

      {/* URL INPUT */}
      <Surface variant="panel" radius="lg" padding="xl" className="mt-10">
        <label
          htmlFor="program-url"
          className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-tertiary"
        >
          URL
        </label>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <Input
              id="program-url"
              type="url"
              inputMode="url"
              placeholder="https://lu.ma/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !parsing) {
                  void handleParse();
                }
              }}
              disabled={parsing || submitting}
            />
          </div>
          <Button
            onClick={() => void handleParse()}
            disabled={parsing || submitting || !url.trim()}
            size="md"
          >
            {parsing ? "Parsing…" : "Parse"}
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-[12px]">
          <span className="text-foreground-tertiary">Try:</span>
          {SAMPLE_URLS.map((s) => (
            <Button
              key={s.label}
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => setUrl(s.value)}
              className="h-auto bg-muted/45 px-2 py-1 font-mono text-[11px] text-foreground-secondary hover:text-foreground"
            >
              {s.label}
            </Button>
          ))}
        </div>
      </Surface>

      {/* PREVIEW + EDIT */}
      {draft ? (
        <Surface
          variant="panel"
          radius="lg"
          padding="xl"
          className="mt-8 flex flex-col gap-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-tertiary">
              Preview · extracted via {draft.extractedBy}
              {sourceLabel ? ` · from ${sourceLabel}` : ""}
            </p>
            {draft.confidence !== undefined ? (
              <span className="rounded-button border border-border bg-muted/45 px-2 py-0.5 font-mono text-[10px] text-foreground-secondary">
                confidence {Math.round(draft.confidence * 100)}%
              </span>
            ) : null}
          </div>

          {warnings.length > 0 ? (
            <Card variant="note" padding="sm">
              <CardContent className="gap-1">
                <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
                  Review before publishing
                </p>
                <ul className="flex flex-col gap-1 text-[12.5px] leading-[1.55] text-foreground-secondary">
                  {warnings.map((w) => (
                    <li key={w}>· {w}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          <Field label="Title">
            <Input
              value={draft.title}
              onChange={(e) =>
                setDraft({ ...draft, title: e.target.value.slice(0, 200) })
              }
              maxLength={200}
              required
            />
          </Field>

          <Field label="Summary">
            <Textarea
              value={draft.summary}
              onChange={(e) =>
                setDraft({ ...draft, summary: e.target.value.slice(0, 2000) })
              }
              rows={3}
              maxLength={2000}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Category">
              <Select
                value={draft.category}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    category: e.target.value as ProgramCategory,
                  })
                }
              >
                {PROGRAM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {PROGRAM_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Place slug (optional)">
              <Input
                value={draft.placeSlug ?? ""}
                placeholder="e.g. buffalo"
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    placeSlug:
                      e.target.value
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, "") || undefined,
                  })
                }
                maxLength={80}
              />
            </Field>

            <Field label="Location (free text)">
              <Input
                value={draft.location ?? ""}
                placeholder="e.g. Buffalo, NY"
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    location: e.target.value.slice(0, 200) || undefined,
                  })
                }
                maxLength={200}
              />
            </Field>

            <Field label="Host (optional)">
              <Input
                value={draft.host ?? ""}
                placeholder="Organizing org"
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    host: e.target.value.slice(0, 200) || undefined,
                  })
                }
                maxLength={200}
              />
            </Field>

            <Field label="Starts (optional)">
              <Input
                type="datetime-local"
                value={isoToLocal(draft.startAt)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    startAt: localToIso(e.target.value),
                  })
                }
              />
            </Field>

            <Field label="Ends (optional)">
              <Input
                type="datetime-local"
                value={isoToLocal(draft.endAt)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    endAt: localToIso(e.target.value),
                  })
                }
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <p className="font-mono text-[11px] text-foreground-tertiary">
              {draft.url}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setDraft(null);
                  setWarnings([]);
                }}
                disabled={submitting}
              >
                Discard
              </Button>
              <Button
                size="md"
                onClick={() => void handlePublish()}
                disabled={submitting || draft.title.trim().length < 2}
              >
                {submitting ? "Publishing…" : "Publish"}
              </Button>
            </div>
          </div>
        </Surface>
      ) : null}

      <p className="mt-10 text-[12px] text-foreground-tertiary">
        Programs are public, free, and listed in the agent-readable feed at{" "}
        <a
          href="/api/programs"
          className="font-mono underline-offset-2 hover:underline"
        >
          /api/programs
        </a>
        .
      </p>
    </PageShell>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-foreground-tertiary">
        {label}
      </span>
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

function isoToLocal(iso?: string): string {
  if (!iso) {
    return "";
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localToIso(local: string): string | undefined {
  if (!local) {
    return undefined;
  }
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) {
    return undefined;
  }
  return d.toISOString();
}
