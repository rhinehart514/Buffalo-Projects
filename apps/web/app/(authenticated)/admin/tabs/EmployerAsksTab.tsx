"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { ADMIN_PANEL_CLASS } from "../components/AdminAtoms";

import { Row, Rows } from "@/components/composition/Rows";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { getIdToken } from "@/lib/http/getIdToken";

const reportSchema = z.object({
  employers: z.array(
    z.object({
      organizationSlug: z.string(),
      organizationName: z.string(),
      waiting: z.number(),
      answered: z.number(),
      next: z.array(
        z.object({
          subject: z.string(),
          askers: z.number(),
          firstAskedAt: z.string(),
        }),
      ),
    }),
  ),
});
type Report = z.infer<typeof reportSchema>;
const linkSchema = z.object({ url: z.string().url(), questions: z.number() });

async function call(init?: RequestInit): Promise<Response> {
  const idToken = await getIdToken();
  if (!idToken) {
    throw new Error("Not authenticated");
  }
  return fetch("/api/admin/employer-asks", {
    ...init,
    headers: {
      Authorization: `Bearer ${idToken}`,
      "content-type": "application/json",
    },
  });
}

/**
 * What people are waiting to hear from each employer, and a way to issue one
 * link carrying up to eight of those questions. Nothing is sent from here:
 * the operator copies the link and sends it themselves. It shows how many
 * people asked, never who.
 */
export function EmployerAsksTab() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const response = await call();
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

  async function issue(organizationSlug: string) {
    setBusy(organizationSlug);
    setError(null);
    try {
      const response = await call({
        method: "POST",
        body: JSON.stringify({ organizationSlug }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const link = linkSchema.parse(await response.json());
      setLinks((current) => ({ ...current, [organizationSlug]: link.url }));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Couldn’t issue");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className={ADMIN_PANEL_CLASS}>
      {error ? <p role="alert">{error}</p> : null}
      {report === null ? (
        <p aria-busy="true">Loading…</p>
      ) : report.employers.length === 0 ? (
        <p>Nobody has asked an employer anything yet.</p>
      ) : (
        report.employers.map((employer) => (
          <div key={employer.organizationSlug} className="mb-10 grid gap-3">
            <Rows
              label={`${employer.organizationName} · ${employer.waiting} waiting, ${employer.answered} answered`}
            >
              {employer.next.map((ask) => (
                <Row
                  key={ask.subject}
                  lead={ask.subject}
                  detail={`First asked ${ask.firstAskedAt.slice(0, 10)}`}
                  figure={String(ask.askers)}
                />
              ))}
            </Rows>
            {links[employer.organizationSlug] ? (
              <Input
                readOnly
                value={links[employer.organizationSlug]}
                aria-label={`Link for ${employer.organizationName}`}
                onFocus={(event) => event.currentTarget.select()}
              />
            ) : (
              <div>
                <Button
                  variant="secondary"
                  disabled={busy !== null || employer.next.length === 0}
                  onClick={() => void issue(employer.organizationSlug)}
                >
                  Issue a link for these {employer.next.length}
                </Button>
              </div>
            )}
          </div>
        ))
      )}
    </section>
  );
}
