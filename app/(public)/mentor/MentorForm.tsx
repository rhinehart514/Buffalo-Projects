"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const CONTRIBUTION_TYPES = [
  "Lead a Mentor Day",
  "Office hours / 1-on-1s",
  "Async feedback on projects",
  "Intros and connections",
  "Just want to be involved",
];

interface FormData {
  name: string;
  email: string;
  linkedin: string;
  expertise: string;
  sessionTypes: string[];
  notes: string;
}

export function MentorForm() {
  const [form, setForm] = useState<FormData>({
    name: "",
    email: "",
    linkedin: "",
    expertise: "",
    sessionTypes: [],
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (submitted && successRef.current) {
      gsap.fromTo(
        successRef.current.children,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, stagger: 0.1, duration: 0.6, ease: "power3.out" },
      );
    }
  }, [submitted]);

  const toggleSessionType = (item: string) => {
    setForm((prev) => ({
      ...prev,
      sessionTypes: prev.sessionTypes.includes(item)
        ? prev.sessionTypes.filter((i) => i !== item)
        : [...prev.sessionTypes, item],
    }));
  };

  const handleSubmit = async () => {
    const newErrors: Record<string, boolean> = {};
    if (!form.name.trim()) {
      newErrors["name"] = true;
    }
    if (!form.email.trim() || !form.email.includes("@")) {
      newErrors["email"] = true;
    }
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setSubmitted(true);
        window.scrollTo(0, 0);
      } else {
        toast.error("Couldn't submit your form. Please try again.");
      }
    } catch (err) {
      console.error("Failed to mentor:", err);
      toast.error("Network error — check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field: string) =>
    `w-full bg-transparent border-b ${
      errors[field] ? "border-red-500/60" : "border-border focus:border-ring/60"
    } py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground`;

  if (submitted) {
    return (
      <div className="flex items-center px-6 py-24 md:px-12 lg:px-20">
        <div ref={successRef} className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
            Mentor signup
          </p>
          <h1 className="mt-6 font-display text-4xl font-semibold tracking-tight text-foreground md:text-6xl">
            You&rsquo;re in.
          </h1>
          <p className="mt-8 text-base md:text-lg leading-relaxed text-muted-foreground">
            We&rsquo;ll reach out to figure out the best way to plug you in.
          </p>
          <div className="mt-16">
            <Link
              href="/"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground no-underline"
            >
              ← Back to home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 md:px-12 lg:px-20 pb-24 pt-16">
      <div className="max-w-2xl">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground md:text-6xl">
          Get involved.
        </h1>
        <p className="mt-4 text-base md:text-lg leading-relaxed text-muted-foreground">
          Lead a Mentor Day, give async feedback, make intros, or just show up
          to office hours. You decide how you want to contribute.
        </p>

        <div ref={formRef} className="mt-16 space-y-10">
          <div className="form-row">
            <label className="mb-2 block font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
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
              aria-invalid={!!errors["name"]}
              autoFocus
            />
          </div>

          <div className="form-row">
            <label className="mb-2 block font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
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
              aria-invalid={!!errors["email"]}
            />
          </div>

          <div className="form-row">
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-muted-foreground">
              LinkedIn URL
            </label>
            <input
              type="url"
              value={form.linkedin}
              onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
              placeholder="https://linkedin.com/in/you"
              className={inputClass("linkedin")}
            />
          </div>

          <div className="form-row">
            <label className="mb-2 block font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
              What are you good at?
            </label>
            <textarea
              value={form.expertise}
              onChange={(e) => setForm({ ...form, expertise: e.target.value })}
              placeholder="What would your Mentor Day be about? (e.g. VC day, international student adapting, OpenClaw setups)"
              rows={4}
              className="w-full resize-none bg-transparent border-b border-border py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring/60"
            />
          </div>

          <div className="form-row">
            <label className="mb-4 block font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
              How do you want to contribute?
            </label>
            <div className="flex flex-wrap gap-3">
              {CONTRIBUTION_TYPES.map((type) => (
                <button
                  key={type}
                  onClick={() => toggleSessionType(type)}
                  className={`rounded-full border px-5 py-2 text-sm transition-all ${
                    form.sessionTypes.includes(type)
                      ? "border-primary bg-primary text-foreground"
                      : "border-border text-muted-foreground hover:border-border-hover"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row">
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-muted-foreground">
              Anything else?
            </label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional"
              rows={3}
              className="w-full resize-none bg-transparent border-b border-border py-3 text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring/60"
            />
          </div>

          <div className="form-row pt-8">
            <button
              onClick={() => void handleSubmit()}
              disabled={submitting}
              className="rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Sign Up as Mentor"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
