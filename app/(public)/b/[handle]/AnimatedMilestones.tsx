"use client";

import { m } from "framer-motion";
import type { ReactNode } from "react";

import {
  staggerContainerInView,
  staggerItemInView,
} from "@/lib/animations";

export function AnimatedMilestoneList({ children }: { children: ReactNode }) {
  return (
    <m.div
      className="space-y-3"
      variants={staggerContainerInView}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true }}
    >
      {children}
    </m.div>
  );
}

export function AnimatedMilestoneCard({ children }: { children: ReactNode }) {
  return (
    <m.div
      variants={staggerItemInView}
      whileInView="show"
      viewport={{ once: true, margin: "-50px" }}
    >
      {children}
    </m.div>
  );
}
