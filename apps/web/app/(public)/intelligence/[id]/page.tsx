import { recordIdSchema } from "@buffalo/schema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRow,
  DetailRows,
  DetailSection,
  DetailWord,
} from "@/components/patterns/Detail";
import { intelligenceEnabled } from "@/intelligence/policy";
import { createIntelligenceRuntime } from "@/intelligence/runtime";
import { publicPageMetadata } from "@/lib/publicPages";

export const dynamic = "force-dynamic";
export const metadata: Metadata = publicPageMetadata({
  title: "Source-backed connections",
  robots: { index: false, follow: false },
});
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
  const { record } = context;
  return (
    <DetailPage
      trail={[
        { label: "Discovery", href: "/intelligence" },
        { label: record.title },
      ]}
      side={
        <DetailProperties title="Evidence">
          {record.evidence.map((evidence) => (
            <DetailProperty key={evidence.sourceId} label="Source">
              <a href={evidence.url}>{evidence.name}</a>
              <DetailWord tone="quiet">
                {evidence.state} · last checked{" "}
                {evidence.observedAt?.slice(0, 10) ?? "unknown"}
              </DetailWord>
            </DetailProperty>
          ))}
        </DetailProperties>
      }
    >
      <p className="text-meta text-ink-2 mb-3 font-medium">
        Source-backed context
      </p>
      <DetailHead title={record.title} lede={record.summary.slice(0, 600)}>
        <a className="text-link text-body justify-self-start" href={record.url}>
          Open the original record
        </a>
      </DetailHead>
      <DetailSection
        id="intelligence-related"
        title="Connected through published references"
      >
        <p className="text-body text-ink-2 mx-2 mt-3 mb-1">
          {context.boundary}
        </p>
        {context.related.length ? (
          <DetailRows>
            {context.related.map((related) => (
              <DetailRow
                key={related.record.id}
                title={related.record.title}
                href={related.record.url}
                meta={`${related.record.kind} · derived connection`}
              >
                <p className="text-ink m-0">
                  {related.record.summary.slice(0, 320)}
                </p>
                <p className="text-meta text-ink-2 mt-1">{related.reason}</p>
              </DetailRow>
            ))}
          </DetailRows>
        ) : (
          <p className="text-body text-ink-2 mx-2 mt-3">
            No supported connections are available in this bounded search.
          </p>
        )}
      </DetailSection>
    </DetailPage>
  );
}
