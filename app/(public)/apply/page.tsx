import type { Metadata } from "next";

import { ApplyForm } from "./ApplyForm";

export const metadata: Metadata = {
  title: "Apply — Buffalo Projects",
  description:
    "Apply to Buffalo Projects, a free 10-week builder accelerator in Buffalo, NY. Build with AI. Ship something real. Present at Demo Day.",
};

export default function ApplyPage() {
  return (
    <div className="relative min-h-screen bg-white text-black">
      <div className="mx-auto max-w-2xl px-4 py-16 sm:py-24">
        <div className="mb-12">
          <h1 className="text-4xl font-bold tracking-tight text-black sm:text-5xl">
            Apply
          </h1>
          <p className="mt-4 text-lg text-black/50">
            Spring 2026 · 10 weeks · Free · Applications close March 15
          </p>
        </div>
        <ApplyForm />
      </div>
    </div>
  );
}
