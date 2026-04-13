"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { fireBurst } from "@/lib/confetti";
import { useAuthStore } from "@/stores/authStore";

const SEEKING_OPTIONS = [
  "internship",
  "job",
  "grant",
  "mentorship",
  "collaboration",
  "event",
  "resource",
  "just looking",
] as const;

export function SoloOnboarding({ onComplete }: { onComplete: () => void }) {
  const { user } = useAuthStore();
  const searchParams = useSearchParams();
  const fromJoin = searchParams.get("from") === "join";

  const hasLinkedInName = !!user?.displayName?.trim();
  const [step, setStep] = useState<1 | 2 | 3>(hasLinkedInName ? 2 : 1);
  const [name, setName] = useState(user?.displayName ?? "");
  const avatarUrl = user?.photoURL ?? null;
  const [projectTitle, setProjectTitle] = useState("");
  const [track, setTrack] = useState<"builder" | "creator" | "explorer">(
    "builder",
  );
  const [tags, setTags] = useState("");
  const [seekingTypes, setSeekingTypes] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [hasApplicationData, setHasApplicationData] = useState(false);

  useEffect(() => {
    if (prefilled) {
      return;
    }
    const prefill = async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }
        const idToken = await currentUser.getIdToken();
        const res = await fetch("/api/builder?check_application=1", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          application?: {
            name?: string;
            track?: string;
            whatToBuild?: string;
          };
        };
        if (data.application) {
          setHasApplicationData(true);
          if (data.application.name) {
            setName(data.application.name);
          }
          if (
            data.application.track === "builder" ||
            data.application.track === "creator" ||
            data.application.track === "explorer"
          ) {
            setTrack(data.application.track);
          } else if (data.application.track === "operator") {
            setTrack("creator"); // legacy "operator" maps to "creator"
          }
          if (data.application.whatToBuild) {
            setProjectTitle(data.application.whatToBuild);
          }
        }
      } catch (_err) {
        // Pre-fill is best-effort — don't block onboarding
      } finally {
        setPrefilled(true);
      }
    };
    void prefill();
  }, [prefilled]);

  // If the user came from the join flow or has application data, skip track selection (step 2)
  const skipTrackSelection = fromJoin || hasApplicationData;

  const handleCreate = async () => {
    if (!name.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }
      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          projectTitle: projectTitle.trim(),
          track,
          tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          seekingTypes,
          avatarUrl: avatarUrl || undefined,
        }),
      });
      if (res.ok) {
        fireBurst();
        onComplete();
      } else {
        toast.error("Couldn\u2019t create your profile. Try again.");
      }
    } catch (err) {
      console.error("Failed to operation:", err);
      toast.error("Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-6 py-8 md:px-8 md:py-10 space-y-8 text-foreground">
      <div>
        <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">
          {fromJoin || hasApplicationData
            ? "Welcome back\u2014let\u2019s finish setup"
            : "Welcome to Buffalo"}
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          {fromJoin || hasApplicationData
            ? "Your application was accepted. Confirm a few details and you\u2019re in."
            : "Set up your profile in 30 seconds. Add projects whenever you\u2019re ready."}
        </p>
      </div>

      <div className="flex items-center gap-2">
        {(skipTrackSelection ? [1, 3] : [1, 2, 3]).map((s) => (
          <div
            key={s}
            className={`h-1 flex-1 rounded-full transition-colors ${
              s <= step ? "bg-primary" : "bg-muted"
            }`}
          />
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4">
          {avatarUrl && (
            <div className="flex items-center gap-3">
              <img
                src={avatarUrl}
                alt=""
                className="h-12 w-12 rounded-full object-cover border border-border"
              />
              <p className="text-sm text-muted-foreground">
                Signed in via LinkedIn
              </p>
            </div>
          )}
          <div className="space-y-1.5">
            <label
              htmlFor="onboard-name"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Your name
            </label>
            <input
              id="onboard-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              required
              className="h-14 w-full rounded-lg border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="onboard-project"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              What are you working on?{" "}
              <span className="normal-case font-normal tracking-normal text-muted-foreground/50">
                optional
              </span>
            </label>
            <input
              id="onboard-project"
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="A side project, class assignment, startup idea..."
              className="h-14 w-full rounded-lg border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
            />
          </div>
          <button
            onClick={() => setStep(skipTrackSelection ? 3 : 2)}
            disabled={!name.trim()}
            className="h-12 rounded-lg bg-primary px-8 text-sm font-semibold text-foreground hover:brightness-110 transition-all disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              What describes you best?
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    value: "builder",
                    label: "Builder",
                    detail: "Making something: an app, a product, a business",
                  },
                  {
                    value: "creator",
                    label: "Creator",
                    detail: "Designing, writing, researching, or organizing",
                  },
                  {
                    value: "explorer",
                    label: "Explorer",
                    detail: "Figuring it out\u2014here to find your thing",
                  },
                ] as const
              ).map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTrack(t.value)}
                  className={`rounded-lg border p-4 text-left transition-all ${
                    track === t.value
                      ? "border-primary/40 bg-primary/[0.08]"
                      : "border-border bg-card hover:border-border-hover"
                  }`}
                >
                  <p className="text-sm font-medium text-foreground">
                    {t.label}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t.detail}
                  </p>
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="onboard-tags"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Tags (comma separated)
            </label>
            <input
              id="onboard-tags"
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="ai, healthcare, saas"
              className="h-14 w-full rounded-lg border border-border bg-input px-4 text-base text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setStep(1)}
              className="h-12 rounded-lg border border-border px-6 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Back
            </button>
            <button
              onClick={() => setStep(3)}
              className="h-12 rounded-lg bg-primary px-8 text-sm font-semibold text-foreground hover:brightness-110 transition-all"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              What are you looking for?
            </p>
            <div className="flex flex-wrap gap-2">
              {SEEKING_OPTIONS.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() =>
                    setSeekingTypes((prev) =>
                      prev.includes(type)
                        ? prev.filter((t) => t !== type)
                        : [...prev, type],
                    )
                  }
                  className={`rounded-full border px-3 py-1.5 text-xs capitalize transition-all ${
                    seekingTypes.includes(type)
                      ? "border-primary/40 bg-primary/15 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-border-hover"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setStep(skipTrackSelection ? 1 : 2)}
              className="h-12 rounded-lg border border-border px-6 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Back
            </button>
            <button
              onClick={() => void handleCreate()}
              disabled={submitting || !name.trim()}
              className="h-12 rounded-lg bg-primary px-8 text-sm font-semibold text-foreground hover:brightness-110 transition-all disabled:opacity-50"
            >
              {submitting ? "Creating\u2026" : "Let\u2019s go"}
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-foreground/30">
        Your page will be live at buffaloprojects.com/b/your-handle
      </p>
    </div>
  );
}
