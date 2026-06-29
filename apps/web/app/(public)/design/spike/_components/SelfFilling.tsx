"use client";

/**
 * SelfFilling — a NEW landing component (spike): the record writing itself.
 * Three real sources (terminal, GitHub, AI·MCP) on the left, the record on the
 * right, with light travelling along the connectors from each source into the
 * record. Built on Magic UI's AnimatedBeam (external, real component), re-skinned
 * to brand blue. This is the honest "it writes itself from your tools" claim,
 * shown rather than stated.
 */

import { Github, Sparkles, Terminal } from "lucide-react";
import { useRef, type RefObject } from "react";

import { AnimatedBeam } from "./AnimatedBeam";

function SourceNode({
  icon: Icon,
  label,
  innerRef,
}: {
  icon: typeof Terminal;
  label: string;
  innerRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="flex items-center gap-3">
      <div
        ref={innerRef}
        className="z-10 flex size-12 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.05] shadow-[0_0_24px_-10px_rgba(47,115,240,0.5)] backdrop-blur-sm"
      >
        <Icon className="size-5 text-white/80" strokeWidth={1.7} aria-hidden />
      </div>
      <span className="text-[13px] text-white/55">{label}</span>
    </div>
  );
}

export function SelfFilling() {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<HTMLDivElement>(null);
  const githubRef = useRef<HTMLDivElement>(null);
  const mcpRef = useRef<HTMLDivElement>(null);
  const recordRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={containerRef}
      className="relative flex h-[440px] w-full items-center justify-between overflow-hidden px-10"
    >
      {/* left — the real sources */}
      <div className="z-10 flex flex-col gap-12">
        <SourceNode
          icon={Terminal}
          label="Terminal · CLI"
          innerRef={terminalRef}
        />
        <SourceNode icon={Github} label="GitHub" innerRef={githubRef} />
        <SourceNode icon={Sparkles} label="AI · MCP" innerRef={mcpRef} />
      </div>

      {/* right — the record assembling */}
      <div
        ref={recordRef}
        className="z-10 flex w-[220px] flex-col gap-2 rounded-2xl border border-[#2f73f0]/35 bg-[#2f73f0]/[0.07] p-4 shadow-[0_0_60px_-14px_rgba(47,115,240,0.6)] backdrop-blur-sm"
      >
        <span className="font-display text-[14px] font-semibold text-white">
          Your record
        </span>
        <span className="text-[11px] text-white/55">
          commits → milestones, idempotent
        </span>
        <div className="mt-1 space-y-1.5">
          {["buffalo-projects-mcp", "Agent-readable twin", "buffalo CLI"].map(
            (t) => (
              <div
                key={t}
                className="rounded-md border border-white/8 bg-white/[0.03] px-2 py-1 text-[11px] text-white/70"
              >
                {t}
              </div>
            ),
          )}
        </div>
      </div>

      {/* the beams — each source feeds the record */}
      <AnimatedBeam
        containerRef={containerRef}
        fromRef={terminalRef}
        toRef={recordRef}
        curvature={-60}
        duration={4}
      />
      <AnimatedBeam
        containerRef={containerRef}
        fromRef={githubRef}
        toRef={recordRef}
        duration={4}
        delay={0.6}
      />
      <AnimatedBeam
        containerRef={containerRef}
        fromRef={mcpRef}
        toRef={recordRef}
        curvature={60}
        duration={4}
        delay={1.2}
      />
    </div>
  );
}
