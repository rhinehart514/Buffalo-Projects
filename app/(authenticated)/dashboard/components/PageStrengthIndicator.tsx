"use client";

import { m, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

import { pop, SPRING } from "@/lib/animations";
import { fireBurst } from "@/lib/confetti";

interface PageStrengthIndicatorProps {
  score: number;
  nextAction: string;
}

const MILESTONES = [25, 50, 75, 100];

/**
 * SVG progress ring showing page strength (0-100).
 * Pops the score on milestone thresholds; fires confetti at 100.
 */
export function PageStrengthIndicator({
  score,
  nextAction,
}: PageStrengthIndicatorProps) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const prevScore = useRef(score);
  const shouldReduceMotion = useReducedMotion();

  // Color based on score
  const color =
    score >= 80
      ? "text-success"
      : score >= 50
        ? "text-primary"
        : "text-warning";

  // Detect milestone crossing
  const crossedMilestone = MILESTONES.some(
    (ms) => prevScore.current < ms && score >= ms,
  );

  useEffect(() => {
    if (crossedMilestone && score === 100 && !shouldReduceMotion) {
      fireBurst();
    }
    prevScore.current = score;
  }, [score, crossedMilestone, shouldReduceMotion]);

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-24 h-24 shrink-0">
        <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
          {/* Background circle */}
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="currentColor"
            className="text-border"
            strokeWidth="6"
          />
          {/* Progress circle */}
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="currentColor"
            className={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 0.5s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <m.span
            key={crossedMilestone ? score : "stable"}
            variants={crossedMilestone ? pop : undefined}
            initial={crossedMilestone ? "initial" : false}
            animate="animate"
            transition={SPRING.snappy}
            className={`text-lg font-bold text-foreground ${score === 100 ? "text-success" : ""}`}
          >
            {score}
          </m.span>
        </div>
      </div>

      <div className="space-y-1 min-w-0">
        <p className="text-xs font-medium text-foreground">Page Strength</p>
        <p className="text-xs text-muted-foreground">{nextAction}</p>
      </div>
    </div>
  );
}
