"use client";

import { useCallback, useState } from "react";
import {
  IconBriefcase,
  IconSchool,
  IconCoin,
  IconUsers,
  IconCalendarEvent,
  IconBook,
  IconHandGrab,
  IconCheck,
  IconSparkles,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { PageShell } from "@/components/page-shell";
import { useAuthStore } from "@/stores/authStore";

const INTEREST_OPTIONS = [
  {
    id: "internship",
    label: "Internships",
    description: "Paid roles to build real things",
    icon: IconSchool,
    gradient: "from-blue-500 to-cyan-400",
    bg: "bg-blue-500/10 border-blue-500/20 hover:border-blue-500/40",
    check: "bg-blue-500 text-white",
  },
  {
    id: "job",
    label: "Jobs",
    description: "Full-time and part-time positions",
    icon: IconBriefcase,
    gradient: "from-violet-500 to-purple-400",
    bg: "bg-violet-500/10 border-violet-500/20 hover:border-violet-500/40",
    check: "bg-violet-500 text-white",
  },
  {
    id: "grant",
    label: "Grants",
    description: "Funding for your projects",
    icon: IconCoin,
    gradient: "from-amber-500 to-orange-400",
    bg: "bg-amber-500/10 border-amber-500/20 hover:border-amber-500/40",
    check: "bg-amber-500 text-white",
  },
  {
    id: "mentorship",
    label: "Mentorship",
    description: "Learn from experienced builders",
    icon: IconUsers,
    gradient: "from-emerald-500 to-green-400",
    bg: "bg-emerald-500/10 border-emerald-500/20 hover:border-emerald-500/40",
    check: "bg-emerald-500 text-white",
  },
  {
    id: "event",
    label: "Events",
    description: "Hackathons, meetups, workshops",
    icon: IconCalendarEvent,
    gradient: "from-pink-500 to-rose-400",
    bg: "bg-pink-500/10 border-pink-500/20 hover:border-pink-500/40",
    check: "bg-pink-500 text-white",
  },
  {
    id: "collaboration",
    label: "Collaborations",
    description: "Find people to build with",
    icon: IconHandGrab,
    gradient: "from-teal-500 to-cyan-400",
    bg: "bg-teal-500/10 border-teal-500/20 hover:border-teal-500/40",
    check: "bg-teal-500 text-white",
  },
  {
    id: "resource",
    label: "Resources",
    description: "Tools, credits, and learning",
    icon: IconBook,
    gradient: "from-indigo-500 to-blue-400",
    bg: "bg-indigo-500/10 border-indigo-500/20 hover:border-indigo-500/40",
    check: "bg-indigo-500 text-white",
  },
] as const;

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
      toast.error("Select at least one type of opportunity.");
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
        toast.error("Couldn\u2019t save preferences. Try again.");
        return;
      }

      setSaved(true);
      toast.success("Preferences saved! We\u2019ll notify you when opportunities launch.");
    } catch {
      toast.error("Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  }, [selected]);

  return (
    <PageShell title="Opportunities" maxWidth="3xl" hideHeader>
      <div className="py-6">
        {/* ── Hero ── */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 border border-primary/20 px-4 py-1.5 mb-6">
            <IconSparkles size={14} className="text-primary" />
            <span className="text-xs font-medium text-primary">Coming Soon</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Opportunities
          </h1>
          <p className="mt-3 text-base text-muted-foreground max-w-lg mx-auto leading-relaxed">
            Jobs, grants, mentorship, and more — matched to your skills and
            interests. We&apos;re curating the best opportunities for Buffalo builders.
          </p>
        </div>

        {/* ── Interest picker ── */}
        <div className="mb-8">
          <p className="text-sm font-medium text-foreground mb-1">
            What are you looking for?
          </p>
          <p className="text-xs text-muted-foreground mb-5">
            Select all that interest you. We&apos;ll match you when we launch.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {INTEREST_OPTIONS.map((option) => {
              const isSelected = selected.has(option.id);
              const Icon = option.icon;
              return (
                <button
                  key={option.id}
                  onClick={() => toggleInterest(option.id)}
                  className={`relative flex items-start gap-3.5 rounded-xl border p-4 text-left transition-all duration-200 ${
                    isSelected
                      ? option.bg + " ring-1 ring-offset-0"
                      : "border-border bg-card hover:border-foreground/15"
                  }`}
                >
                  {/* Icon */}
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${option.gradient} text-white shadow-sm`}
                  >
                    <Icon size={18} stroke={1.5} />
                  </div>

                  {/* Text */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {option.label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {option.description}
                    </p>
                  </div>

                  {/* Check */}
                  {isSelected && (
                    <div
                      className={`absolute top-3 right-3 flex h-5 w-5 items-center justify-center rounded-full ${option.check} shadow-sm`}
                    >
                      <IconCheck size={12} stroke={2.5} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Save button ── */}
        <div className="flex flex-col items-center gap-3">
          <button
            onClick={() => void handleSavePreferences()}
            disabled={selected.size === 0 || saving || saved}
            className={`rounded-full px-8 py-3 text-sm font-semibold transition-all duration-200 disabled:cursor-not-allowed ${
              saved
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : selected.size > 0
                  ? "bg-primary text-primary-foreground hover:brightness-110 shadow-lg shadow-primary/20"
                  : "bg-secondary text-muted-foreground border border-border"
            }`}
          >
            {saving
              ? "Saving..."
              : saved
                ? "Preferences saved"
                : selected.size > 0
                  ? `Save ${selected.size} preference${selected.size !== 1 ? "s" : ""}`
                  : "Select your interests above"}
          </button>

          {saved && (
            <p className="text-xs text-muted-foreground animate-fadeIn">
              We&apos;ll email you at{" "}
              <span className="text-foreground font-medium">
                {user?.email}
              </span>{" "}
              when opportunities go live.
            </p>
          )}
        </div>

        {/* ── Bottom info ── */}
        <div className="mt-16 rounded-xl border border-border bg-card/50 p-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground tabular-nums">
                50+
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Opportunities curated
              </p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">WNY</p>
              <p className="text-xs text-muted-foreground mt-1">
                Local + remote roles
              </p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
                Free
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Always free for builders
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
