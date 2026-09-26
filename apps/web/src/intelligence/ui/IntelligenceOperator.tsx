"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import { coverageSchema } from "../contracts";

import { ConfirmButton } from "./ConfirmButton";
import "./intelligence.css";

import { buildingRequest } from "@/building/ui/client";
import { Button } from "@/components/ui/Button";

const healthSchema = z.object({
  health: z.object({
    sources: z.array(
      z.object({
        sourceId: z.string(),
        projectedAt: z.string(),
        status: z.string(),
        revision: z.number(),
        count: z.number(),
      }),
    ),
    truncated: z.boolean(),
  }),
  coverage: z.array(coverageSchema),
  policyVersion: z.string(),
  questionVersion: z.string(),
  configuredModel: z.string(),
  modelConfigured: z.boolean(),
  shadowEnabled: z.boolean(),
  modelRankingEnabled: z.boolean(),
  externalDeliveryEnabled: z.boolean(),
  evaluatedAt: z.string(),
});
export function IntelligenceOperator() {
  const [health, setHealth] = useState<z.infer<typeof healthSchema> | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      setHealth(
        await buildingRequest("/api/intelligence/operator", healthSchema),
      );
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Operator read failed");
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function run(action: "refresh_sources" | "run_watches", dryRun = true) {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await buildingRequest(
        "/api/intelligence/operator",
        z.record(z.string(), z.unknown()),
        JSON.stringify(
          action === "refresh_sources" ? { action, dryRun } : { action },
        ),
      );
      setResult(JSON.stringify(response, null, 2));
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Operation failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="intel-page">
      <header className="intel-heading">
        <p className="intel-eyebrow">Operator access</p>
        <h1>Buffalo intelligence</h1>
        <p>
          Source coverage, index changes and processing controls. This view does
          not expose other people&apos;s private intentions.
        </p>
      </header>
      {error ? (
        <p className="intel-error" role="alert">
          {error}
        </p>
      ) : null}
      {!health && !error ? <p role="status">Checking source health…</p> : null}
      {health ? (
        <>
          <section className="intel-section">
            <h2>Decision configuration</h2>
            <p>
              {health.configuredModel} · question {health.questionVersion} ·
              policy {health.policyVersion}
            </p>
            <p>
              Provider key{" "}
              {health.modelConfigured ? "configured" : "not configured"}. Shadow
              review{" "}
              {health.shadowEnabled
                ? "enabled for authorized operator requests"
                : "off"}
              . Model-controlled ranking{" "}
              {health.modelRankingEnabled ? "on" : "off"}. Outbound delivery{" "}
              {health.externalDeliveryEnabled ? "on" : "off"}.
            </p>
            <p className="intel-note">
              A configured key does not establish quality. Synthetic contract
              tests and real-world match quality are separate release gates.
            </p>
          </section>
          <section className="intel-section">
            <h2>Coverage</h2>
            <div className="intel-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Kind</th>
                    <th>Status</th>
                    <th>Records</th>
                    <th>Limits</th>
                  </tr>
                </thead>
                <tbody>
                  {health.coverage.map((item) => (
                    <tr key={item.kind}>
                      <th>{item.kind}</th>
                      <td>{item.status.replaceAll("_", " ")}</td>
                      <td>{item.count}</td>
                      <td>{item.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="intel-section">
            <h2>Projection history</h2>
            <p>
              Compare the existing published Jobs and Events snapshots. Entering
              or leaving the index is not proof that an upstream job opened or
              closed.
            </p>
            <div className="intel-actions">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  void run("refresh_sources");
                }}
              >
                Preview index changes
              </Button>
              <ConfirmButton
                disabled={busy}
                label="Record index changes"
                question="Record current public index versions in the intelligence journal? No upstream data or publication will change."
                onConfirm={() => {
                  void run("refresh_sources", false);
                }}
              />
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  void run("run_watches");
                }}
              >
                Check due private watches
              </Button>
            </div>
            <div className="intel-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Projected at</th>
                    <th>Revision</th>
                    <th>Records</th>
                  </tr>
                </thead>
                <tbody>
                  {health.health.sources.map((source) => (
                    <tr key={source.sourceId}>
                      <th>
                        <a
                          href={`/api/intelligence/changes?source=${encodeURIComponent(source.sourceId)}`}
                        >
                          {source.sourceId}
                        </a>
                      </th>
                      <td>{source.projectedAt}</td>
                      <td>{source.revision}</td>
                      <td>{source.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!health.health.sources.length ? (
              <p>No projection runs have been recorded.</p>
            ) : null}
            {health.health.truncated ? (
              <p>Only the first 100 source states are shown.</p>
            ) : null}
          </section>
        </>
      ) : null}
      {busy ? <p role="status">Running a bounded, local operation…</p> : null}
      {result ? (
        <section className="intel-section">
          <h2>Operation receipt</h2>
          <pre className="intel-export">{result}</pre>
        </section>
      ) : null}
    </div>
  );
}
