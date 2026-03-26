"use client";

import {
  IconCheck,
  IconBriefcase,
  IconSchool,
  IconCoin,
  IconUsers,
  IconCalendar,
  IconArrowsShuffle,
  IconBook,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { OpportunitiesTeaser } from "./components/OpportunitiesTeaser";
import { OpportunityPreviewCard } from "./components/OpportunityPreviewCard";

import { PageShell } from "@/components/page-shell";
import { staggerContainer, bounceIn } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";

const INTEREST_OPTIONS = [
  { id: "internship", label: "Internships", icon: IconSchool },
  { id: "job", label: "Jobs", icon: IconBriefcase },
  { id: "grant", label: "Grants", icon: IconCoin },
  { id: "mentorship", label: "Mentorship", icon: IconUsers },
  { id: "event", label: "Events", icon: IconCalendar },
  { id: "collaboration", label: "Collaborations", icon: IconArrowsShuffle },
  { id: "resource", label: "Resources", icon: IconBook },
] as const;

const PREVIEW_OPPORTUNITIES = [
  {
    type: "internship",
    title: "Frontend Engineering Intern",
    org: "Buffalo Startup",
  },
  { type: "job", title: "Full-Stack Developer", org: "WNY Tech Co" },
  {
    type: "grant",
    title: "Student Builder Grant — $2,500",
    org: "43North Foundation",
  },
];

export default function DashboardOpportunities() {
  const { user } = useAuthStore();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleInterest = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setSaved(false);
  }, []);

  const handleSavePreferences = useCallback(async () => {
    if (selected.size === 0) {
      toast.error("Select at least one type.");
      return;
    }

    setSaving(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("You need to be signed in.");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ seekingTypes: Array.from(selected) }),
      });

      if (!res.ok) {
        toast.error("Couldn\u2019t save. Try again.");
        return;
      }

      setSaved(true);
      toast.success("Preferences saved.");
    } catch {
      toast.error("Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  }, [selected]);

  return (
    <PageShell
      title="Opportunities"
      subtitle="Internships, jobs, grants, and more — matched to what you build."
      maxWidth="3xl"
    >
      <div className="space-y-8">
        {/* ── Teaser ── */}
        <OpportunitiesTeaser tags={[]} />

        {/* ── Blurred previews ── */}
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
            Preview
          </p>
          <m.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            {PREVIEW_OPPORTUNITIES.map((opp) => (
              <OpportunityPreviewCard
                key={opp.title}
                type={opp.type}
                title={opp.title}
                org={opp.org}
              />
            ))}
          </m.div>
        </div>

        {/* ── Interest picker ── */}
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-3">
            Tell us what to show you first
          </p>

          <div className="flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((option) => {
              const isSelected = selected.has(option.id);
              const Icon = option.icon;
              return (
                <m.button
                  key={option.id}
                  onClick={() => toggleInterest(option.id)}
                  whileTap={{ scale: 0.95 }}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-sm transition-all ${
                    isSelected
                      ? "border-primary/30 bg-primary/10 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-foreground/15 hover:text-foreground"
                  }`}
                >
                  <Icon size={14} />
                  {isSelected && (
                    <m.span
                      variants={bounceIn}
                      initial="initial"
                      animate="animate"
                    >
                      <IconCheck
                        size={14}
                        stroke={2.5}
                        className="text-primary"
                      />
                    </m.span>
                  )}
                  {option.label}
                </m.button>
              );
            })}
          </div>
        </div>

        {/* ── Save ── */}
        <div className="space-y-3">
          <button
            onClick={() => void handleSavePreferences()}
            disabled={selected.size === 0 || saving || saved}
            className={`rounded-full px-6 py-2.5 text-sm font-medium transition-all disabled:cursor-not-allowed ${
              saved
                ? "bg-primary/10 text-primary border border-primary/20"
                : selected.size > 0
                  ? "bg-primary text-primary-foreground hover:brightness-110"
                  : "bg-secondary text-muted-foreground border border-border"
            }`}
          >
            {saving
              ? "Saving..."
              : saved
                ? "You're on the list"
                : "Get notified when opportunities launch"}
          </button>

          {saved && (
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">
                We&apos;ll email{" "}
                <span className="text-foreground">{user?.email}</span> when
                opportunities go live.
              </p>
              <Link
                href="/dashboard"
                className="text-xs text-primary hover:text-primary/80 transition-colors no-underline inline-block"
              >
                Back to dashboard &rarr;
              </Link>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}
