"use client";

import { IconBell, IconSparkles } from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";

import { EmptyState } from "@/components/ui-next";
import { ANIMATIONS } from "@/lib/animations";

const GRADIENT_BG =
  "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)";

export function NotificationsScreen() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: GRADIENT_BG }}
      />
      <div
        className="pointer-events-none absolute h-[250px] w-[700px] rounded-full opacity-50"
        style={{
          left: 150,
          top: 40,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.09) 0%, transparent 70%)",
        }}
      />
      <div
        className="pointer-events-none absolute h-[500px] w-[700px] rounded-full opacity-40"
        style={{
          left: 500,
          top: 20,
          background:
            "radial-gradient(ellipse at center, rgba(99,102,241,0.06) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 px-12 py-10 pl-24">
        {/* Title section */}
        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ANIMATIONS.transition.butter}
          className="mb-8 flex flex-col gap-3.5"
        >
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#3B82F630] bg-[#3B82F61F] px-3.5 py-1.5 shadow-[0_0_24px_rgba(59,130,246,0.15)]">
            <IconSparkles size={12} className="text-[#3B82F6]" />
            <span className="text-[11px] font-semibold tracking-[0.2em] text-[#3B82F6] font-[family-name:var(--font-geist-mono)]">
              COMING SOON
            </span>
          </span>
          <h1 className="text-[40px] font-bold leading-[1.1] tracking-[-0.02em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            Notifications
          </h1>
          <p className="text-base leading-[1.5] text-[#8B8FA5]">
            Stay on top of what&apos;s happening across your projects and
            opportunities.
          </p>
        </m.div>

        {/* Empty state */}
        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.08 }}
        >
          <EmptyState
            icon={<IconBell size={32} />}
            title="Notifications are coming soon"
            description="We're building a notification system to keep you updated on vouches, opportunities, and cohort activity. Check back soon."
            action={
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center gap-2 rounded-full bg-[#3B82F6] px-5 text-sm font-medium text-white shadow-[0_0_24px_rgba(59,130,246,0.4)] transition-colors hover:bg-[#60A5FA]"
              >
                Back to dashboard
              </Link>
            }
          />
        </m.div>
      </div>
    </div>
  );
}
