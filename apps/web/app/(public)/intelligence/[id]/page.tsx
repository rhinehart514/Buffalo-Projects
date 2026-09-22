import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { recordIdSchema } from "@/building/contracts";
import {
  createIntelligenceRuntime,
  intelligenceEnabled,
} from "@/intelligence/runtime";
import "@/intelligence/ui/intelligence.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Source-backed connections | Buffalo Projects",
  robots: { index: false, follow: false },
};
export default async function ContextPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!intelligenceEnabled() || !recordIdSchema.safeParse(id).success) {
    notFound();
  }
  const context = await createIntelligenceRuntime().inspect({ id });
  if (!context.record) {
    notFound();
  }
  return (
    <div className="intel-page">
      <header className="intel-heading">
        <a href="/intelligence">Back to discovery</a>
        <p className="intel-eyebrow">Source-backed context</p>
        <h1>{context.record.title}</h1>
        <p>{context.record.summary.slice(0, 600)}</p>
        <a href={context.record.url}>Open the original record</a>
      </header>
      <section className="intel-section">
        <h2>Connected through published references</h2>
        <p>{context.boundary}</p>
        {context.related.length ? (
          context.related.map((related) => (
            <article className="intel-result" key={related.record.id}>
              <p className="intel-meta">
                {related.record.kind} · derived connection
              </p>
              <h3>
                <a href={related.record.url}>{related.record.title}</a>
              </h3>
              <p>{related.record.summary.slice(0, 320)}</p>
              <p className="intel-note">{related.reason}</p>
            </article>
          ))
        ) : (
          <p>No supported connections are available in this bounded search.</p>
        )}
      </section>
      <section className="intel-section">
        <h2>Evidence</h2>
        {context.record.evidence.map((evidence) => (
          <p key={evidence.sourceId}>
            <a href={evidence.url}>{evidence.name}</a> · {evidence.state} · last
            checked {evidence.observedAt?.slice(0, 10) ?? "unknown"}
          </p>
        ))}
      </section>
    </div>
  );
}
