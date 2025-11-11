"use client";

import React from "react";

import { ScrollReveal } from "@/components/motion";
import { cn } from "@/lib/utils";
import { headingStyles, bodyStyles } from "@/styles/typography";

import { ArrowRight, Share2, Sparkles, Upload } from "lucide-react";

export function QuickImportSection() {
  return (
    <section className="py-20 md:py-32 px-6 md:px-8 border-t border-white/20">
      <div className="max-w-6xl mx-auto">
        {/* Headline */}
        <ScrollReveal>
          <div className="text-center mb-16 md:mb-20 max-w-3xl mx-auto">
            <h2
              className={cn(
                headingStyles({
                  level: "h2",
                  weight: "medium",
                  align: "center",
                }),
                "text-neutral-100 mb-6",
              )}
            >
              Go public in 2 minutes
            </h2>
            <p
              className={cn(
                bodyStyles({ variant: "lead", align: "center" }),
                "text-neutral-400",
              )}
            >
              No website needed. No complex setup. Just share what you've
              already built.
            </p>
          </div>
        </ScrollReveal>

        {/* 3-Step Flow */}
        <div className="relative">
          {/* Connection Lines (desktop only) */}
          <div className="hidden md:block absolute top-[72px] left-[20%] right-[20%] h-[2px] bg-gradient-to-r from-white/0 via-white/20 to-white/0" />
          <div className="hidden md:block absolute top-[72px] left-[20%] right-[20%] h-[2px] bg-gradient-to-r from-blue-500/0 via-blue-500/40 to-blue-500/0 animate-pulse" />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
            {/* Step 1: Import */}
            <ScrollReveal delay={0}>
              <ImportStepCard
                stepNumber={1}
                icon={<Upload className="w-6 h-6" />}
                title="Import"
                description="GitHub URL, website link, or fill a simple form"
                details={[
                  "Paste your GitHub repo URL",
                  "Scrape your live site",
                  "Or manually add project info",
                ]}
              />
            </ScrollReveal>

            {/* Step 2: Preview */}
            <ScrollReveal delay={0.15}>
              <ImportStepCard
                stepNumber={2}
                icon={<Sparkles className="w-6 h-6" />}
                title="Preview"
                description="AI extracts project details. Add your story."
                details={[
                  "AI reads your README & code",
                  "Add screenshots & description",
                  "Customize what shows publicly",
                ]}
              />
            </ScrollReveal>

            {/* Step 3: Publish */}
            <ScrollReveal delay={0.3}>
              <ImportStepCard
                stepNumber={3}
                icon={<Share2 className="w-6 h-6" />}
                title="Publish"
                description="Your page is live. Share with the ecosystem."
                details={[
                  "Get a public Buffalo Projects page",
                  "Discoverable by mentors & investors",
                  "Share your unique URL anywhere",
                ]}
              />
            </ScrollReveal>
          </div>
        </div>

        {/* Footer CTA */}
        <ScrollReveal delay={0.45}>
          <div className="mt-16 md:mt-20 text-center">
            <p
              className={cn(
                bodyStyles({ variant: "base", align: "center" }),
                "text-neutral-500 flex items-center justify-center gap-2",
              )}
            >
              <span>Already building?</span>
              <ArrowRight className="w-4 h-4" />
              <span className="text-neutral-300 font-medium">
                Make it public now
              </span>
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

function ImportStepCard({
  stepNumber,
  icon,
  title,
  description,
  details,
}: {
  stepNumber: number;
  icon: React.ReactNode;
  title: string;
  description: string;
  details: string[];
}) {
  return (
    <div className="relative group cursor-default">
      {/* Card Container */}
      <div
        className="relative rounded-3xl border border-white/[0.08]
                   bg-gradient-to-b from-white/[0.03] to-transparent
                   backdrop-blur-sm
                   p-8 md:p-10
                   shadow-[0_8px_32px_rgba(0,0,0,0.12)]
                   transition-all duration-500
                   hover:border-white/[0.15]
                   hover:shadow-[0_12px_48px_rgba(0,0,0,0.2)]
                   hover:scale-[1.02]
                   min-h-[320px] flex flex-col"
      >
        {/* Step Number Badge */}
        <div className="absolute -top-4 -right-4 w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 border-2 border-white/20 flex items-center justify-center font-bold text-white text-sm shadow-lg group-hover:scale-110 transition-transform">
          {stepNumber}
        </div>

        {/* Icon */}
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl border border-white/15 bg-white/5 text-white mb-6 transition-all duration-300 group-hover:border-blue-500/50 group-hover:bg-blue-500/10 group-hover:scale-110 group-hover:text-blue-400">
          {icon}
        </div>

        {/* Title */}
        <h3
          className={cn(
            headingStyles({ level: "h3" }),
            "text-neutral-100 mb-3 transition-colors group-hover:text-white",
          )}
        >
          {title}
        </h3>

        {/* Description */}
        <p
          className={cn(
            bodyStyles({ variant: "base" }),
            "text-neutral-400 mb-6 transition-colors group-hover:text-neutral-300",
          )}
        >
          {description}
        </p>

        {/* Details List */}
        <ul className="space-y-2 mt-auto">
          {details.map((detail, index) => (
            <li
              key={index}
              className="flex items-start gap-2 text-sm text-neutral-500 group-hover:text-neutral-400 transition-colors"
            >
              <ArrowRight className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-500/60" />
              <span>{detail}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
