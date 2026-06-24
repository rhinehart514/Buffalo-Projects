/**
 * /design — JsonTwin demos.
 *
 * The agent-readable twin as first-class design. Rendered in both shapes it
 * ships: framed (window chrome + endpoint label, the landing / agent-view form)
 * and frameless (for embedding inside docs or a reference). The proof to look
 * for is the RATIONED color — keys neutral, structure muted, values foreground,
 * and exactly ONE success-blue token: the reachable endpoint path. Blue points
 * at the live interface, not at syntax.
 */

import { JsonTwin } from "@/components/ui-next";

// Illustrative sample (a demo builder), NOT real product data — enough to show
// nesting and the one endpoint-path accent.
const SAMPLE_TWIN = {
  handle: "ada-builds",
  track: "builder",
  tags: ["Buffalo, NY", "Hardware", "Agent-readable"],
  interfaces: {
    publicJson: { url: "/b/ada-builds/json" },
    builderMcp: { package: "buffalo-projects-mcp" },
  },
  workLog: [
    { title: "Soil-sensor mesh v2" },
    { title: "Released firmware 1.4" },
  ],
};

export function JsonTwinDemos() {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <p className="eyebrow-strong">Framed (endpoint label)</p>
        <div className="max-w-[460px]">
          <JsonTwin data={SAMPLE_TWIN} endpoint="/b/ada-builds/json" />
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          The agent-readable record presented as design, not a curl dump. The
          window chrome carries the endpoint; the body is deterministically
          colorized — keys in neutral{" "}
          <code className="font-mono text-[12px]">foreground-secondary</code>,
          structure muted, string values foreground. Blue is rationed to the one
          token that is genuinely live: the reachable endpoint path inside{" "}
          <code className="font-mono text-[12px]">
            interfaces.publicJson.url
          </code>
          .
        </p>
      </div>

      <div className="space-y-3">
        <p className="eyebrow-strong">Frameless (embedded)</p>
        <div className="max-w-[460px]">
          <JsonTwin data={SAMPLE_TWIN} frame={false} />
        </div>
        <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
          Without the window chrome, for inline use in the{" "}
          <code className="font-mono text-[12px]">/developers</code> reference
          or a record&rsquo;s &ldquo;Agent view.&rdquo; Pure presentational — no
          client runtime, so it renders in a server component.
        </p>
      </div>
    </div>
  );
}
