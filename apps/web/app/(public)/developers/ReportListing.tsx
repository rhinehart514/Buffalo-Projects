import { REPORT_REASONS, REPORT_REQUEST } from "./content";
import { Code, CodeBlock, DocSection, prose } from "./parts";

import { cn } from "@/lib/utils";

// INTEGRATION: confirm report_job_issue + /api/jobs/sources
const REPORT_MCP_TOOL = "report_job_issue";
const SOURCE_SCORECARD_PATH = "/api/jobs/sources";

export function ReportListing() {
  return (
    <DocSection
      id="report"
      eyebrow="Corrections"
      title="Report a wrong listing."
    >
      <p className={cn("mt-5", prose)}>
        If a listing is closed, shows the wrong pay, place, or date, or
        isn&apos;t a real job, tell us. On any job page, choose{" "}
        <strong className="text-foreground">Something wrong?</strong>. No
        account is needed. Reports are stored with a keyed hash for abuse
        control, never your IP address.
      </p>
      <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)]">
        <div className="min-w-0">
          <CodeBlock label="Report request">{REPORT_REQUEST}</CodeBlock>
          <p className="mt-4 text-[14px] leading-[1.6] text-foreground-secondary">
            <Code>reason</Code> is one of {REPORT_REASONS}. <Code>note</Code> is
            optional, up to 500 characters. The endpoint accepts requests from
            buffaloprojects.com pages and allows 20 reports an hour per person.
          </p>
        </div>
        <aside
          aria-label="Reporting from an agent"
          className="min-w-0 border-t border-border pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0"
        >
          <h3 className="text-[15px] font-semibold text-foreground">
            From an agent
          </h3>
          <p className="mt-2 text-[14px] leading-[1.6] text-foreground-secondary">
            The Jobs MCP tool <Code>{REPORT_MCP_TOOL}</Code> files the same
            report from inside Claude, ChatGPT, or your own agent.
          </p>
          <p className="mt-3 text-[14px] leading-[1.6] text-foreground-secondary">
            How often each source&apos;s listings are reported and corrected:{" "}
            <a
              className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
              href={SOURCE_SCORECARD_PATH}
            >
              source scorecard
            </a>
            .
          </p>
        </aside>
      </div>
    </DocSection>
  );
}
