"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Track = "builder" | "operator";

interface DiagnosticAnswers {
  hasIdea: boolean | null;
  talkedToUsers: boolean | null;
  hasProduct: boolean | null;
  hasRealUsers: boolean | null;
}

interface FormData {
  name: string;
  email: string;
  school: string;
  track: Track | "";
  diagnostics: DiagnosticAnswers;
  whatToBuild: string;
  startupStatus: string;
  whyBuffaloProjects: string;
  heardAbout: string;
  preferredDays: string[];
}

const DAY_OPTIONS = [
  "Tuesday evening",
  "Wednesday evening",
  "Thursday evening",
  "Saturday morning",
];

const trackOptions = [
  {
    id: "builder" as Track,
    title: "Builder",
    desc: "I have an idea I want to ship. Validate it, build it, and pitch at Demo Day.",
  },
  {
    id: "operator" as Track,
    title: "Operator",
    desc: "I want to build something that changes how I work. Solve a real problem and show the impact at Demo Day.",
  },
];

function TrackSelection({ onSelect }: { onSelect: (track: Track) => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) {
      return;
    }
    gsap.fromTo(
      ref.current.querySelectorAll(".track-card"),
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, stagger: 0.1, duration: 0.6, ease: "power3.out" },
    );
  }, []);

  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div ref={ref} className="max-w-5xl">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-primary/70">
          Join — Spring 2026
        </p>
        <h1 className="mt-4 text-4xl md:text-6xl font-bold tracking-tight text-foreground">
          Pick your track.
        </h1>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <a
            href="/program"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110"
          >
            Not sure? See the program first
          </a>
          <p className="text-sm text-muted-foreground">
            Free to join. We&rsquo;ll match you with a pod of 4-6 people working
            on similar things.
          </p>
        </div>
        <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2">
          {trackOptions.map((t) => (
            <button
              key={t.id}
              onClick={() => onSelect(t.id)}
              className="track-card rounded-xl border border-border bg-card p-8 text-left transition-all duration-300 hover:border-primary/30 hover:bg-primary/[0.04]"
            >
              <h2 className="text-2xl font-bold text-foreground">{t.title}</h2>
              <p className="mt-3 text-sm text-muted-foreground">{t.desc}</p>
              <p className="mt-6 text-sm text-primary">Select →</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function YesNo({
  value,
  onChange,
}: {
  value: boolean | null;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex gap-3 pt-2">
      {[
        { label: "Yes", val: true },
        { label: "No", val: false },
      ].map(({ label, val }) => (
        <button
          key={label}
          onClick={() => onChange(val)}
          className={`rounded-full border px-6 py-2 text-sm transition-all ${
            value === val
              ? "border-primary bg-primary text-foreground"
              : "border-border text-muted-foreground hover:border-border-hover"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function DetailsForm({
  track,
  onBack,
  onSubmit,
  submitting = false,
}: {
  track: Track;
  onBack: () => void;
  onSubmit: (data: FormData) => void;
  submitting?: boolean;
}) {
  const formRef = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<FormData>({
    name: "",
    email: "",
    school: "",
    track,
    diagnostics: {
      hasIdea: null,
      talkedToUsers: null,
      hasProduct: null,
      hasRealUsers: null,
    },
    whatToBuild: "",
    startupStatus: "",
    whyBuffaloProjects: "",
    heardAbout: "",
    preferredDays: [],
  });
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!formRef.current) {
      return;
    }
    gsap.fromTo(
      formRef.current.querySelectorAll(".form-row"),
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, stagger: 0.06, duration: 0.5, ease: "power3.out" },
    );
  }, []);

  const toggleDay = (day: string) => {
    setForm((prev) => ({
      ...prev,
      preferredDays: prev.preferredDays.includes(day)
        ? prev.preferredDays.filter((d) => d !== day)
        : [...prev.preferredDays, day],
    }));
  };

  const handleSubmit = () => {
    const newErrors: Record<string, boolean> = {};
    if (!form.name.trim()) {
      newErrors["name"] = true;
    }
    if (!form.email.trim() || !form.email.includes("@")) {
      newErrors["email"] = true;
    }
    if (!form.whyBuffaloProjects.trim()) {
      newErrors["whyBuffaloProjects"] = true;
    }
    if (track === "builder" && !form.whatToBuild.trim()) {
      newErrors["whatToBuild"] = true;
    }
    if (track === "operator" && !form.startupStatus.trim()) {
      newErrors["startupStatus"] = true;
    }
    if (form.preferredDays.length === 0) {
      newErrors["preferredDays"] = true;
    }
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    onSubmit(form);
  };

  const inputClass = (field: string) =>
    `w-full bg-transparent border-b ${
      errors[field]
        ? "border-destructive/60"
        : "border-border focus:border-primary/60"
    } py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground/35 focus-visible:ring-1 focus-visible:ring-ring/20`;

  const updateDiag = (key: keyof DiagnosticAnswers, val: boolean) => {
    setForm({ ...form, diagnostics: { ...form.diagnostics, [key]: val } });
  };

  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div className="max-w-2xl">
        <div className="form-row flex items-center gap-4">
          <button
            onClick={onBack}
            className="text-sm text-muted-foreground hover:text-muted-foreground transition-colors"
          >
            ← Back
          </button>
          <span className="text-border">|</span>
          <span className="text-sm font-mono text-primary">
            {track === "builder" ? "Builder" : "Operator"}
          </span>
        </div>

        <h1 className="form-row mt-12 text-4xl md:text-5xl font-bold tracking-tight text-foreground">
          What are you working on?
        </h1>

        <div ref={formRef} className="mt-12 space-y-8">
          <div className="form-row">
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-primary/70">
              Name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                setErrors({ ...errors, name: false });
              }}
              placeholder="Your full name"
              className={inputClass("name")}
              aria-invalid={errors["name"] || undefined}
              autoFocus
            />
            {errors["name"] && (
              <p className="mt-1.5 text-xs text-destructive/70">
                Name is required.
              </p>
            )}
          </div>

          <div className="form-row">
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-primary/70">
              Email *
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => {
                setForm({ ...form, email: e.target.value });
                setErrors({ ...errors, email: false });
              }}
              placeholder="you@example.com"
              className={inputClass("email")}
              aria-invalid={errors["email"] || undefined}
            />
            {errors["email"] && (
              <p className="mt-1.5 text-xs text-destructive/70">
                Valid email is required.
              </p>
            )}
          </div>

          <div className="form-row">
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-muted-foreground">
              School or organization
            </label>
            <input
              type="text"
              value={form.school}
              onChange={(e) => setForm({ ...form, school: e.target.value })}
              placeholder="Optional"
              className={inputClass("school")}
            />
          </div>

          <div className="form-row space-y-8 rounded-xl border border-border bg-card p-8">
            <p className="font-mono text-xs tracking-[0.3em] uppercase text-primary">
              Quick diagnostic
            </p>
            <div>
              <label className="mb-2 block text-sm text-muted-foreground">
                Do you have an idea?
              </label>
              <YesNo
                value={form.diagnostics.hasIdea}
                onChange={(v) => updateDiag("hasIdea", v)}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-muted-foreground">
                Have you talked to potential users?
              </label>
              <YesNo
                value={form.diagnostics.talkedToUsers}
                onChange={(v) => updateDiag("talkedToUsers", v)}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-muted-foreground">
                Do you have a working product?
              </label>
              <YesNo
                value={form.diagnostics.hasProduct}
                onChange={(v) => updateDiag("hasProduct", v)}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-muted-foreground">
                Do you have real users?
              </label>
              <YesNo
                value={form.diagnostics.hasRealUsers}
                onChange={(v) => updateDiag("hasRealUsers", v)}
              />
            </div>
          </div>

          <div className="form-row">
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-primary/70">
              {track === "operator"
                ? "What problem do you want to solve? *"
                : "What do you want to build? *"}
            </label>
            <textarea
              value={
                track === "operator" ? form.startupStatus : form.whatToBuild
              }
              onChange={(e) => {
                if (track === "operator") {
                  setForm({ ...form, startupStatus: e.target.value });
                  setErrors({ ...errors, startupStatus: false });
                } else {
                  setForm({ ...form, whatToBuild: e.target.value });
                  setErrors({ ...errors, whatToBuild: false });
                }
              }}
              placeholder={
                track === "builder"
                  ? "An idea, a hunch, or 'I don't know yet' — all valid"
                  : "A workflow to automate, a process to fix, a tool your team needs — what's the problem?"
              }
              rows={2}
              aria-invalid={
                errors[
                  track === "operator" ? "startupStatus" : "whatToBuild"
                ] || undefined
              }
              className={`w-full resize-none bg-transparent border-b ${
                errors[track === "operator" ? "startupStatus" : "whatToBuild"]
                  ? "border-destructive/60"
                  : "border-border focus:border-primary/60"
              } py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground/20`}
            />
            {errors[track === "operator" ? "startupStatus" : "whatToBuild"] && (
              <p className="mt-1.5 text-xs text-destructive/70">
                This field is required.
              </p>
            )}
          </div>

          <div className="form-row">
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-primary/70">
              Why Buffalo Projects? *
            </label>
            <textarea
              value={form.whyBuffaloProjects}
              onChange={(e) => {
                setForm({ ...form, whyBuffaloProjects: e.target.value });
                setErrors({ ...errors, whyBuffaloProjects: false });
              }}
              placeholder="What are you hoping to get out of this?"
              rows={2}
              aria-invalid={errors["whyBuffaloProjects"] || undefined}
              className={`w-full resize-none bg-transparent border-b ${
                errors["whyBuffaloProjects"]
                  ? "border-destructive/60"
                  : "border-border focus:border-primary/60"
              } py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground`}
            />
            {errors["whyBuffaloProjects"] && (
              <p className="mt-1.5 text-xs text-destructive/70">
                This field is required.
              </p>
            )}
          </div>

          <div className="form-row">
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-muted-foreground">
              How did you hear about us?
            </label>
            <input
              type="text"
              value={form.heardAbout}
              onChange={(e) => setForm({ ...form, heardAbout: e.target.value })}
              placeholder="Optional"
              className={inputClass("heardAbout")}
            />
          </div>

          <div className="form-row">
            <label
              className={`mb-4 block font-mono text-xs tracking-[0.3em] uppercase ${errors["preferredDays"] ? "text-destructive/70" : "text-primary/70"}`}
            >
              Preferred days for weekly sessions{" "}
              {errors["preferredDays"] && (
                <span className="normal-case tracking-normal text-destructive/60">
                  — select at least one
                </span>
              )}
            </label>
            <div className="flex flex-wrap gap-3">
              {DAY_OPTIONS.map((day) => (
                <button
                  key={day}
                  onClick={() => toggleDay(day)}
                  className={`flex h-10 items-center gap-2 rounded-full border px-5 text-sm transition-all ${
                    form.preferredDays.includes(day)
                      ? "border-primary bg-primary text-foreground"
                      : "border-border text-muted-foreground hover:border-border-hover"
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border text-xs ${
                      form.preferredDays.includes(day)
                        ? "border-foreground/30 bg-foreground/20"
                        : "border-border"
                    }`}
                  >
                    {form.preferredDays.includes(day) && "✓"}
                  </span>
                  {day}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row pt-8">
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="bg-primary text-foreground px-10 py-3.5 rounded-full text-sm font-medium hover:brightness-110 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {submitting ? "Submitting..." : "Sign me up"}
            </button>
            <p className="mt-4 text-sm text-muted-foreground">
              We&rsquo;ll be in touch before April 7.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Success({ track }: { track: Track }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) {
      return;
    }
    gsap.fromTo(
      ref.current.children,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, stagger: 0.1, duration: 0.6, ease: "power3.out" },
    );
  }, []);

  return (
    <div className="flex min-h-screen items-center px-6 md:px-12 lg:px-20">
      <div ref={ref} className="max-w-2xl">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-primary">
          You&rsquo;re in
        </p>
        <h1 className="mt-6 text-4xl md:text-6xl font-bold tracking-tight text-foreground">
          Let&rsquo;s build.
        </h1>
        <p className="mt-8 text-base md:text-lg leading-relaxed text-muted-foreground">
          You&rsquo;re in for the <span className="text-primary">{track}</span>{" "}
          track. We&rsquo;re putting pods together now — expect to hear from us
          before kickoff on April 7. In the meantime, start thinking about what
          you want to ship.
        </p>
        <div className="mt-16">
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:text-primary transition-colors"
          >
            ← Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ApplyForm() {
  const [step, setStep] = useState<"track" | "details" | "success">("track");
  const [track, setTrack] = useState<Track | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleTrackSelect = (t: Track) => {
    setTrack(t);
    setStep("details");
    window.scrollTo(0, 0);
  };

  const handleSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        setStep("success");
        window.scrollTo(0, 0);
      } else {
        toast.error("Couldn't submit your application. Please try again.");
      }
    } catch {
      toast.error("Network error — check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (step === "success" && track) {
    return <Success track={track} />;
  }
  if (step === "details" && track) {
    return (
      <DetailsForm
        track={track}
        submitting={submitting}
        onBack={() => {
          setStep("track");
          window.scrollTo(0, 0);
        }}
        onSubmit={(data) => void handleSubmit(data)}
      />
    );
  }
  return <TrackSelection onSelect={handleTrackSelect} />;
}
