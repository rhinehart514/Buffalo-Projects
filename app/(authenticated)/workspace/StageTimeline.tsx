/* eslint-disable curly */
"use client";

import gsap from "gsap";
import { useRef, useEffect } from "react";

import { STAGE_ORDER, STAGE_META } from "@/types/accelerator";
import type { Stage, StageProgress } from "@/types/accelerator";

interface StageTimelineProps {
  currentStage: Stage;
  stageProgress: StageProgress[];
  onStageSelect: (stage: Stage) => void;
}

export default function StageTimeline({
  currentStage,
  stageProgress,
  onStageSelect,
}: StageTimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!containerRef.current) return;
    const activeIdx = STAGE_ORDER.indexOf(currentStage);
    const node = nodesRef.current[activeIdx];
    if (node) {
      gsap.fromTo(
        node,
        { scale: 0.9, opacity: 0.7 },
        { scale: 1, opacity: 1, duration: 0.4, ease: "power2.out" }
      );
    }
  }, [currentStage]);

  function getStatus(stage: Stage): "complete" | "active" | "locked" {
    const sp = stageProgress.find((s) => s.stage === stage);
    return sp?.status ?? "locked";
  }

  return (
    <div ref={containerRef} className="flex flex-col gap-0">
      {STAGE_ORDER.map((stage, i) => {
        const status = getStatus(stage);
        const meta = STAGE_META[stage];
        const isLast = i === STAGE_ORDER.length - 1;

        return (
          <div key={stage} className="flex gap-3">
            {/* Node + connector line */}
            <div className="flex flex-col items-center">
              <button
                ref={(el) => { nodesRef.current[i] = el; }}
                onClick={() => status !== "locked" && onStageSelect(stage)}
                disabled={status === "locked"}
                className={`
                  w-8 h-8 flex items-center justify-center shrink-0 border transition-colors
                  ${status === "complete"
                    ? "bg-blue-500/20 border-blue-500 text-blue-500"
                    : status === "active"
                    ? "bg-blue-500 border-blue-500 text-black"
                    : "bg-white/5 border-white/10 text-white/20 cursor-not-allowed"
                  }
                `}
              >
                {status === "complete" ? (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <span className="text-xs font-mono">{i + 1}</span>
                )}
              </button>
              {!isLast && (
                <div
                  className={`w-px flex-1 min-h-[2rem] ${
                    status === "complete" ? "bg-blue-500/40" : "bg-white/5"
                  }`}
                />
              )}
            </div>

            {/* Label */}
            <button
              onClick={() => status !== "locked" && onStageSelect(stage)}
              disabled={status === "locked"}
              className={`pb-6 text-left ${status === "locked" ? "cursor-not-allowed" : "cursor-pointer"}`}
            >
              <p
                className={`font-mono text-sm leading-none ${
                  status === "active"
                    ? "text-blue-500"
                    : status === "complete"
                    ? "text-white/80"
                    : "text-white/20"
                }`}
              >
                {meta.label}
              </p>
              <p className="text-[11px] font-mono text-white/40 mt-1">
                {meta.week}
              </p>
            </button>
          </div>
        );
      })}
    </div>
  );
}
