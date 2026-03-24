"use client";

import { m } from "framer-motion";
import type { ReactNode } from "react";

import { staggerContainer, staggerItem } from "@/lib/motion";

export function AnimatedMilestoneList({ children }: { children: ReactNode }) {
  return (
    <m.div
      className="space-y-3"
      variants={staggerContainer}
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
      variants={staggerItem}
      whileInView="show"
      viewport={{ once: true, margin: "-50px" }}
    >
      {children}
    </m.div>
  );
}
