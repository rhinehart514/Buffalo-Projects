"use client";

import {
  Award,
  CheckCircle,
  GraduationCap,
  Link as LinkIcon,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui-next";
import { logger } from "@/utils/logger";

/**
 * University landing — scope-flagged.
 *
 * Spec: PAGES.md §3.8. Mirrors /employer exactly with different copy.
 */
export function UniversityScreen() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    org: "",
    contact: "",
    email: "",
    useCase: "",
  });

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/access-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, kind: "university" }),
      });
      if (!res.ok && res.status !== 404) {
        logger.warn("Access request POST returned non-ok", {
          status: res.status,
        });
      }
      setSubmitted(true);
    } catch (err) {
      logger.error("Access request submit failed", err);
      setError("Could not send. Try again in a moment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative min-h-dvh overflow-hidden bg-background text-foreground">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-32 h-[500px] w-[500px] -translate-x-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(59,130,246,0.18) 0%, transparent 70%)",
          opacity: 0.35,
        }}
      />

      <div className="relative mx-auto max-w-5xl px-5 pt-12 pb-24 md:px-8">
        {/* Hero */}
        <section className="rounded-[20px] border border-glass-border bg-glass-fill p-6 shadow-[0_8px_40px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.03)] backdrop-blur-surface md:p-8">
          <p className="text-[11px] font-bold uppercase tracking-[1px] text-muted-foreground">
            For universities
          </p>
          <h1 className="mt-3 text-2xl font-bold leading-tight text-foreground md:text-[28px]">
            Your students are building. Now there&apos;s a record.
          </h1>
          <p className="mt-3 max-w-[520px] text-[14px] leading-relaxed text-foreground-secondary">
            Buffalo Projects gives every student in your program a project page
            that builds itself — work logs, GitHub activity, deployed projects,
            and peer verification. You get a cohort dashboard. They get
            something real to show for it.
          </p>
          <div className="mt-5">
            <Button asChild size="md">
              <a href="#request-access">Request access</a>
            </Button>
          </div>
        </section>

        {/* Three-up value */}
        <section className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ValueCard
            icon={
              <GraduationCap
                size={20}
                strokeWidth={1.5}
                className="text-primary"
              />
            }
            title="Your cohort, tracked. See who's shipping, who needs a nudge, and who's ready to demo."
          />
          <ValueCard
            icon={
              <LinkIcon size={20} strokeWidth={1.5} className="text-primary" />
            }
            title="Connects to your existing program — we don't replace anything, we make it visible."
          />
          <ValueCard
            icon={
              <Award size={20} strokeWidth={1.5} className="text-primary" />
            }
            title="Students leave with a verified project page. Not a certificate. A record."
          />
        </section>

        {/* Form / success */}
        <section
          id="request-access"
          className="mx-auto mt-10 max-w-[560px] scroll-mt-24"
        >
          <div className="rounded-[20px] border border-glass-border bg-glass-fill p-6 shadow-[0_8px_40px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.03)] backdrop-blur-surface md:p-8">
            {submitted ? (
              <div className="text-center">
                <CheckCircle
                  aria-hidden
                  size={32}
                  strokeWidth={1.5}
                  className="mx-auto text-success"
                />
                <h2 className="mt-4 text-lg font-semibold text-foreground">
                  We&apos;ll be in touch.
                </h2>
                <p className="mt-2 text-[14px] text-foreground-secondary">
                  Your program sounds like exactly what we&apos;re building for.
                  We&apos;ll reach out before we open the partner dashboard.
                </p>
                <div className="mt-5">
                  <Link
                    href="/"
                    className="inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium text-foreground-secondary transition-colors hover:text-foreground"
                  >
                    Back to home
                  </Link>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  void onSubmit(e);
                }}
                className="space-y-4"
                noValidate
              >
                <header>
                  <h2 className="text-lg font-semibold text-foreground">
                    Get early access.
                  </h2>
                  <p className="mt-1 text-[13px] text-foreground-secondary">
                    We&apos;ll reach out when we open partner tools. You&apos;ll
                    be first.
                  </p>
                </header>

                <Field
                  label="Org name"
                  value={form.org}
                  onChange={(v) => setForm((f) => ({ ...f, org: v }))}
                  required
                />
                <Field
                  label="Contact name"
                  value={form.contact}
                  onChange={(v) => setForm((f) => ({ ...f, contact: v }))}
                  required
                />
                <Field
                  label="Work email"
                  type="email"
                  value={form.email}
                  onChange={(v) => setForm((f) => ({ ...f, email: v }))}
                  required
                />
                <TextareaField
                  label="Use case"
                  placeholder="What does your program look like? How do students currently show their work?"
                  value={form.useCase}
                  onChange={(v) => setForm((f) => ({ ...f, useCase: v }))}
                />

                {error && (
                  <p role="alert" className="text-[13px] text-destructive">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-medium text-black transition-colors hover:bg-white/90 disabled:opacity-60"
                >
                  {submitting && (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      strokeWidth={1.5}
                    />
                  )}
                  Send request
                </button>

                <p className="text-center text-xs text-muted-foreground">
                  No commitments. No per-seat pricing. We&apos;ll follow up when
                  the partner tools are built.
                </p>
              </form>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function ValueCard({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="rounded-[20px] border border-glass-border bg-glass-fill p-6 backdrop-blur-surface">
      <div>{icon}</div>
      <p className="mt-4 text-[15px] font-semibold leading-snug text-foreground">
        {title}
      </p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-foreground-secondary">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="h-10 w-full rounded-xl border border-glass-border bg-glass-fill-elevated px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:outline-none"
      />
    </label>
  );
}

function TextareaField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-foreground-secondary">
        {label}
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={4}
        className="w-full rounded-xl border border-glass-border bg-glass-fill-elevated px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:outline-none"
      />
    </label>
  );
}
