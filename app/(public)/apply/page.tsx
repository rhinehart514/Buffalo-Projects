import type { Metadata } from "next";

import { ApplyForm } from "./ApplyForm";

export const metadata: Metadata = {
  title: "Apply — Buffalo Projects",
  description:
    "Apply to Buffalo Projects, a free 10-week builder accelerator in Buffalo, NY. Build with AI. Ship something real. Present at Demo Day.",
};

export default function ApplyPage() {
  return (
    <div className="relative min-h-screen bg-[#FAF7F2] text-[#1a1a1a]">
      <div className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
        <div className="mb-12 text-center">
          <h1 className="text-4xl font-bold tracking-tight text-[#2C5F2D] sm:text-5xl">
            Apply to Buffalo Projects
          </h1>
          <p className="mt-4 text-lg text-[#4a4a4a]">
            Spring 2026 Cohort · 10 weeks · Free · Applications close March 15
          </p>
        </div>
        <ApplyForm />
      </div>
    </div>
  );
}
