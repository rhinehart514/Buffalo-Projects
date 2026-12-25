"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { relativeTime } from "../components/AdminAtoms";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Row, Rows } from "@/components/ui/Rows";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { getIdToken } from "@/services/http/getIdToken";

const reportSchema = z.object({
  employers: z.array(
    z.object({
      organizationSlug: z.string(),
      organizationName: z.string(),
      waiting: z.number(),
      answered: z.number(),
    }),
  ),
  reads: z.array(
    z.object({
      id: z.string(),
      organizationSlug: z.string(),
      organizationName: z.string(),
      recipientEmail: z.string(),
      status: z.enum(["revoked", "expired", "published", "opened", "unopened"]),
      domain: z.enum(["same", "different", "unknown"]),
      asked: z.number(),
      published: z.number(),
      createdAt: z.string(),
      firstOpenedAt: z.string().nullable(),
    }),
  ),
});
type Report = z.infer<typeof reportSchema>;
type ReadStatus = Report["reads"][number]["status"];

const madeSchema = z.object({
  url: z.string().url(),
  asked: z.number(),
  optional: z.number(),
});

const errorSchema = z.object({ error: z.string().optional() });

const TONE: Record<ReadStatus, TelemetryTone> = {
  published: "done",
  opened: "live",
  unopened: "queued",
  expired: "idle",
  revoked: "failed",
};

const WORD: Record<ReadStatus, string> = {
  published: "Published",
  opened: "Opened",
  unopened: "Not opened",
  expired: "Expired",
  revoked: "Revoked",
};

const DOMAIN_WORDS = {
  same: "email on the site’s domain",
  different: "email on another domain",
  unknown: "",
} as const;

async function call(path: string, init?: RequestInit): Promise<Response> {
  const idToken = await getIdToken();
  if (!idToken) {
    throw new Error("Not authenticated");
  }
  return fetch(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${idToken}`,
      "content-type": "application/json",
    },
  });
}

/**
 * Employer replies: who people are waiting to hear from, a way to make one
 * private link for an Organization, and where each link has got to. Nothing is
 * sent from here: the operator copies the link and passes it on. A link can
 * only be copied the moment it is made, because only its hash is kept. It
 * shows how many people asked, never who.
 */
export function EmployerReadsTab() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [email, setEmail] = useState("");
  const [made, setMade] = useState<z.infer<typeof madeSchema> | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await call("/api/admin/employer-reads");
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      setReport(reportSchema.parse(await response.json()));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t load");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function make() {
    setBusy(true);
    setError(null);
    setMade(null);
    try {
      const response = await call("/api/admin/employer-reads", {
        method: "POST",
        body: JSON.stringify({ organizationSlug: slug, recipientEmail: email }),
      });
      if (!response.ok) {
        const body = errorSchema.safeParse(
          await response.json().catch(() => null),
        );
        throw new Error(
          body.success && body.data.error
            ? body.data.error
            : `HTTP ${response.status}`,
        );
      }
      setMade(madeSchema.parse(await response.json()));
      await load();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t make it");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setError(null);
    try {
      const response = await call(`/api/admin/employer-reads/${id}/revoke`, {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      await load();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t revoke");
    }
  }

  return (
    <div className="min-w-0 font-sans">
      {error ? (
        <p role="alert" className="mb-4 text-body text-error-ink">
          {error}
        </p>
      ) : null}

      <form
        className="mb-10 grid max-w-4xl gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          void make();
        }}
      >
        <Input
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          placeholder="Organization address, e.g. moog"
          aria-label="Organization address"
        />
        <Input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Who it goes to"
          aria-label="Recipient email"
        />
        <div>
          <Button
            type="submit"
            disabled={busy || !slug.trim() || !email.trim()}
          >
            Make a link
          </Button>
        </div>
        {made ? (
          <div className="grid gap-2 md:col-span-3">
            <Input
              readOnly
              value={made.url}
              aria-label="Link to send"
              onFocus={(event) => event.currentTarget.select()}
            />
            <p className="text-body text-ink-2">
              {made.asked} asked
              {made.optional > 0
                ? `, ${made.optional} more if they have a minute`
                : ""}
            </p>
            <div>
              <Button
                variant="secondary"
                onClick={() => void navigator.clipboard?.writeText(made.url)}
              >
                Copy
              </Button>
            </div>
          </div>
        ) : null}
      </form>

      {report === null ? (
        <p aria-busy="true" className="text-body text-ink-2">
          Loading…
        </p>
      ) : (
        <>
          {report.employers.length > 0 ? (
            <div className="mb-10">
              <Rows label="Waiting to hear">
                {report.employers.map((employer) => (
                  <Row
                    key={employer.organizationSlug}
                    lead={employer.organizationName}
                    detail={`${employer.answered} answered`}
                    figure={String(employer.waiting)}
                    action={
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSlug(employer.organizationSlug)}
                      >
                        Use
                      </Button>
                    }
                  />
                ))}
              </Rows>
            </div>
          ) : null}
          <Rows label="Links">
            {report.reads.map((read) => (
              <Row
                key={read.id}
                lead={`${read.organizationName} · ${read.recipientEmail}`}
                detail={[
                  `Made ${relativeTime(read.createdAt)}`,
                  read.firstOpenedAt
                    ? `opened ${relativeTime(read.firstOpenedAt)}`
                    : null,
                  `${read.asked} asked`,
                  DOMAIN_WORDS[read.domain] || null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                figure={read.published > 0 ? `${read.published} published` : ""}
                action={
                  <>
                    <StatusWord status={TONE[read.status]}>
                      {WORD[read.status]}
                    </StatusWord>
                    {read.status === "revoked" ||
                    read.status === "expired" ? null : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void revoke(read.id)}
                      >
                        Revoke
                      </Button>
                    )}
                  </>
                }
              />
            ))}
          </Rows>
          {report.reads.length === 0 ? (
            <p className="text-body text-ink-2">No links yet.</p>
          ) : null}
        </>
      )}
    </div>
  );
}
