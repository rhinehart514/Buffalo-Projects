"use client";

import { IconBrandGithub, IconCheck, IconRocket } from "@tabler/icons-react";
import { m, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { fireBurst } from "@/lib/confetti";
import type { Builder } from "@/types/accelerator";

const butterTransition = { type: "spring", stiffness: 300, damping: 30 };

// ── Step indicator ──────────────────────────────────────────────────

function StepIndicator({
  current,
  total,
}: {
  current: number;
  total: number;
}) {
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: total }, (_, i) => {
        const step = i + 1;
        const done = step < current;
        const active = step === current;
        return (
          <div key={step} className="flex items-center gap-2 flex-1">
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all duration-300 ${
                done
                  ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                  : active
                    ? "bg-primary/15 text-primary border border-primary/30"
                    : "bg-muted text-muted-foreground/40 border border-transparent"
              }`}
            >
              {done ? <IconCheck size={14} /> : step}
            </div>
            {step < total && (
              <div
                className={`h-px flex-1 transition-colors duration-300 ${
                  done ? "bg-emerald-500/30" : "bg-border"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Auth helper ─────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    toast.error("Please sign in to continue.");
    return null;
  }
  return currentUser.getIdToken();
}

// ── Step 1: What are you building? ──────────────────────────────────

function StepProject({
  onNext,
}: {
  onNext: (projectId: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = useCallback(async () => {
    if (!title.trim()) {return;}
    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setSubmitting(false);
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const res = await fetch("/api/builder/projects", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          projectUrl: url.trim() || undefined,
          privacy: "public",
        }),
      });

      clearTimeout(timeout);

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(err.error || "Could not create project. Try again.");
        setSubmitting(false);
        return;
      }

      const data = (await res.json()) as {
        project: { id: string };
      };
      onNext(data.project.id);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Request timed out. Please try again.");
      } else {
        toast.error("Something went wrong. Please try again.");
      }
      setSubmitting(false);
    }
  }, [title, description, url, onNext]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">
          What are you building?
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          This becomes the first project on your builder page. You can always
          edit it later.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="ob-project-title"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Project name
          </label>
          <input
            id="ob-project-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="My SaaS app, food truck, research project..."
            autoFocus
            maxLength={200}
            className="h-12 w-full rounded-lg border border-border bg-input px-4 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="ob-project-desc"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            One-line description
          </label>
          <input
            id="ob-project-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Helping small businesses track inventory with AI"
            maxLength={300}
            className="h-12 w-full rounded-lg border border-border bg-input px-4 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="ob-project-url"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            URL{" "}
            <span className="normal-case font-normal tracking-normal text-muted-foreground/50">
              optional
            </span>
          </label>
          <input
            id="ob-project-url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://myproject.com"
            className="h-12 w-full rounded-lg border border-border bg-input px-4 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
          />
        </div>
      </div>

      <button
        onClick={() => void handleSubmit()}
        disabled={submitting || !title.trim()}
        className="h-12 w-full rounded-lg bg-primary px-8 text-sm font-semibold text-foreground hover:brightness-110 transition-all disabled:opacity-50"
      >
        {submitting ? "Creating..." : "Next"}
      </button>
    </div>
  );
}

// ── Step 2: What did you ship recently? ─────────────────────────────

function StepMilestone({
  projectId,
  onNext,
  onBack,
}: {
  projectId: string;
  onNext: () => void;
  onBack: () => void;
}) {
  const [shipped, setShipped] = useState("");
  const [learned, setLearned] = useState("");
  const [next, setNext] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = shipped.trim() && learned.trim() && next.trim();

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) {return;}
    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setSubmitting(false);
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const res = await fetch("/api/builder/milestones", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          shipped: shipped.trim(),
          learned: learned.trim(),
          next: next.trim(),
          projectId,
        }),
      });

      clearTimeout(timeout);

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(err.error || "Could not save milestone. Try again.");
        setSubmitting(false);
        return;
      }

      fireBurst();
      onNext();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Request timed out. Please try again.");
      } else {
        toast.error("Something went wrong. Please try again.");
      }
      setSubmitting(false);
    }
  }, [shipped, learned, next, projectId, canSubmit, onNext]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">
          What did you ship recently?
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your first milestone. This is proof of work that shows up on your
          builder page.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="ob-shipped"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Shipped
          </label>
          <textarea
            id="ob-shipped"
            value={shipped}
            onChange={(e) => setShipped(e.target.value)}
            placeholder="Built the landing page, ran 5 user interviews, launched beta..."
            rows={2}
            maxLength={2000}
            className="w-full rounded-lg border border-border bg-input px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="ob-learned"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Learned
          </label>
          <textarea
            id="ob-learned"
            value={learned}
            onChange={(e) => setLearned(e.target.value)}
            placeholder="Users care more about speed than features, pricing model needs work..."
            rows={2}
            maxLength={2000}
            className="w-full rounded-lg border border-border bg-input px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="ob-next"
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Next
          </label>
          <textarea
            id="ob-next"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            placeholder="Ship onboarding flow, reach 10 users, apply to YC..."
            rows={2}
            maxLength={2000}
            className="w-full rounded-lg border border-border bg-input px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 resize-none"
          />
        </div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={onBack}
          className="h-12 rounded-lg border border-border px-6 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Back
        </button>
        <button
          onClick={() => void handleSubmit()}
          disabled={submitting || !canSubmit}
          className="h-12 flex-1 rounded-lg bg-primary px-8 text-sm font-semibold text-foreground hover:brightness-110 transition-all disabled:opacity-50"
        >
          {submitting ? "Saving..." : "Next"}
        </button>
      </div>
    </div>
  );
}

// ── Step 3: Connect your tools ──────────────────────────────────────

function StepTools({
  builder,
  onBack,
  onFinish,
}: {
  builder: Builder;
  onBack: () => void;
  onFinish: () => void;
}) {
  const [connecting, setConnecting] = useState(false);
  const [writesCode, setWritesCode] = useState<boolean | null>(null);

  const handleConnectGithub = useCallback(() => {
    setConnecting(true);
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          setConnecting(false);
          return;
        }
        const res = await fetch("/api/github/connect", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(
            err.error || "GitHub connection is not available right now.",
          );
          setConnecting(false);
          return;
        }
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        toast.error("Could not start GitHub connection. Please try again.");
        setConnecting(false);
      } catch {
        toast.error("Something went wrong connecting to GitHub.");
        setConnecting(false);
      }
    })();
  }, []);

  const hasGithub = !!builder.githubUsername;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">
          Connect your tools
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Optional. Your project and milestone are already live on your page.
        </p>
      </div>

      {/* Fork: do you write code? */}
      {!hasGithub && writesCode === null && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-foreground">
            Do you write code?
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setWritesCode(true)}
              className="rounded-lg border border-border bg-card p-4 text-left hover:border-primary/30 transition-all"
            >
              <p className="text-sm font-medium text-foreground">Yes</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Connect GitHub to show repos and activity
              </p>
            </button>
            <button
              onClick={() => setWritesCode(false)}
              className="rounded-lg border border-border bg-card p-4 text-left hover:border-primary/30 transition-all"
            >
              <p className="text-sm font-medium text-foreground">No</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Milestones are already building your page
              </p>
            </button>
          </div>
        </div>
      )}

      {/* GitHub connect */}
      {!hasGithub && writesCode === true && (
        <div className="rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <IconBrandGithub size={20} className="text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">
                Connect GitHub
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Repos, languages, and commits auto-populate your page.
              </p>
            </div>
            <button
              onClick={handleConnectGithub}
              disabled={connecting}
              className="shrink-0 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-50"
            >
              {connecting ? "Connecting..." : "Connect"}
            </button>
          </div>
        </div>
      )}

      {/* GitHub already connected */}
      {hasGithub && (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.03] p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10">
              <IconCheck size={20} className="text-emerald-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">
                GitHub connected as @{builder.githubUsername}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Your repos and activity will sync automatically.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Non-coder encouragement */}
      {writesCode === false && (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.03] p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10">
              <IconRocket size={20} className="text-emerald-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">
                Your milestones are already building your page
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Every update you ship is proof of work. No code needed.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Coming soon integrations */}
      <div className="rounded-lg border border-border/60 bg-card/50 p-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          More integrations coming soon
        </p>
        <div className="flex flex-wrap gap-2">
          {["Stripe", "Twitter / X", "Figma", "Notion"].map((name) => (
            <span
              key={name}
              className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground/60"
            >
              {name}
            </span>
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={onBack}
          className="h-12 rounded-lg border border-border px-6 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Back
        </button>
        <button
          onClick={onFinish}
          className="h-12 flex-1 rounded-lg bg-primary px-8 text-sm font-semibold text-foreground hover:brightness-110 transition-all"
        >
          See my page
        </button>
      </div>
    </div>
  );
}

// ── Main OnboardingFlow ─────────────────────────────────────────────

interface OnboardingFlowProps {
  builder: Builder;
  displayName: string;
}

export function OnboardingFlow({ builder, displayName }: OnboardingFlowProps) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [projectId, setProjectId] = useState<string | null>(null);

  const handleProjectCreated = useCallback((id: string) => {
    setProjectId(id);
    setStep(2);
  }, []);

  const handleMilestoneDone = useCallback(() => {
    setStep(3);
  }, []);

  const handleFinish = useCallback(() => {
    fireBurst();
    router.push(`/b/${builder.handle}`);
  }, [router, builder.handle]);

  const handleBackToStep1 = useCallback(() => {
    setStep(1);
  }, []);

  const handleBackToStep2 = useCallback(() => {
    setStep(2);
  }, []);

  return (
    <div className="h-[calc(100vh-3rem)] flex flex-col overflow-y-auto text-foreground selection:bg-primary/20">
      <div className="flex-1 flex items-start justify-center px-5 pt-8 pb-12 md:px-6 md:pt-12">
        <m.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={butterTransition}
          className="w-full max-w-lg space-y-8"
        >
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
              Hey {displayName}, let&apos;s build your page
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Three quick steps. Your builder page goes live the moment you
              finish.
            </p>
          </div>

          {/* Step indicator */}
          <StepIndicator current={step} total={3} />

          {/* Step content */}
          <AnimatePresence mode="wait">
            <m.div
              key={step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {step === 1 && (
                <StepProject onNext={handleProjectCreated} />
              )}
              {step === 2 && projectId && (
                <StepMilestone
                  projectId={projectId}
                  onNext={handleMilestoneDone}
                  onBack={handleBackToStep1}
                />
              )}
              {step === 3 && (
                <StepTools
                  builder={builder}
                  onBack={handleBackToStep2}
                  onFinish={handleFinish}
                />
              )}
            </m.div>
          </AnimatePresence>
        </m.div>
      </div>
    </div>
  );
}
