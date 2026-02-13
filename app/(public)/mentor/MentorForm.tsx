"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const SESSION_TYPES = [
  "One-time guest lecture",
  "Monthly workshop",
  "Weekly office hours",
];

const DAY_OPTIONS = [
  "Tuesday evening",
  "Wednesday evening",
  "Thursday evening",
  "Saturday morning",
];

interface FormData {
  name: string;
  email: string;
  linkedin: string;
  expertise: string;
  sessionTypes: string[];
  preferredDays: string[];
  notes: string;
}

export function MentorForm() {
  const [form, setForm] = useState<FormData>({
    name: "",
    email: "",
    linkedin: "",
    expertise: "",
    sessionTypes: [],
    preferredDays: [],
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

  const toggleItem = (
    field: "sessionTypes" | "preferredDays",
    item: string,
  ) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(item)
        ? prev[field].filter((i) => i !== item)
        : [...prev[field], item],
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
      }
    } catch {
      // silently fail
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field: string) =>
    `w-full bg-white/[0.04] border ${
      errors[field]
        ? "border-red-500/60"
        : "border-white/[0.08] focus:border-[#3B82F6]/50"
    } rounded-xl px-4 py-3 text-lg text-white outline-none transition-colors placeholder:text-white/30`;

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center bg-black px-6 md:px-16 lg:px-24">
        <div ref={successRef} className="max-w-2xl">
          <p className="text-sm uppercase tracking-[0.2em] text-[#3B82F6]">
            mentor signup
          </p>
          <h1 className="mt-6 text-5xl font-bold tracking-tight text-white md:text-7xl">
            You&rsquo;re in.
          </h1>
          <p className="mt-8 text-lg leading-relaxed text-white/60 md:text-xl">
            We&rsquo;ll reach out to schedule your first session. Thanks for
            volunteering your expertise.
          </p>
          <div className="mt-16">
            <Link
              href="/"
              className="text-sm uppercase tracking-[0.15em] text-white/40 transition-colors hover:text-[#3B82F6]"
            >
              ← back to home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black px-6 pb-20 pt-32 md:px-16 lg:px-24">
      <div className="max-w-2xl">
        <h1 className="text-5xl font-bold tracking-tight text-white md:text-7xl">
          Teach what you know.
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-white/60">
          Volunteer to lead workshops. Pick your topic. Set your schedule.
        </p>

        <div ref={formRef} className="mt-16 space-y-10">
          {/* Name */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/50">
              name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                setErrors({ ...errors, name: false });
              }}
              placeholder="your full name"
              className={inputClass("name")}
              autoFocus
            />
          </div>

          {/* Email */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/50">
              email *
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
            />
          </div>

          {/* LinkedIn */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/50">
              linkedin url
            </label>
            <input
              type="url"
              value={form.linkedin}
              onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
              placeholder="https://linkedin.com/in/you"
              className={inputClass("linkedin")}
            />
          </div>

          {/* Expertise */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/50">
              what are you good at?
            </label>
            <textarea
              value={form.expertise}
              onChange={(e) => setForm({ ...form, expertise: e.target.value })}
              placeholder="Topics you could teach a workshop on"
              rows={4}
              className="w-full resize-none rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-3 text-lg text-white outline-none transition-colors placeholder:text-white/30 focus:border-[#3B82F6]/50"
            />
          </div>

          {/* Session Types */}
          <div className="form-row">
            <label className="mb-4 block text-xs uppercase tracking-[0.2em] text-white/50">
              what type of sessions?
            </label>
            <div className="flex flex-wrap gap-3">
              {SESSION_TYPES.map((type) => (
                <button
                  key={type}
                  onClick={() => toggleItem("sessionTypes", type)}
                  className={`rounded-xl border px-5 py-2.5 text-sm transition-all ${
                    form.sessionTypes.includes(type)
                      ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                      : "border-white/[0.08] text-white/60 hover:border-white/[0.15] hover:text-white/80"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {/* Preferred Days */}
          <div className="form-row">
            <label className="mb-4 block text-xs uppercase tracking-[0.2em] text-white/50">
              preferred days (select all that apply)
            </label>
            <div className="flex flex-wrap gap-3">
              {DAY_OPTIONS.map((day) => (
                <button
                  key={day}
                  onClick={() => toggleItem("preferredDays", day)}
                  className={`rounded-xl border px-5 py-2.5 text-sm transition-all ${
                    form.preferredDays.includes(day)
                      ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                      : "border-white/[0.08] text-white/60 hover:border-white/[0.15] hover:text-white/80"
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/50">
              anything else?
            </label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="optional"
              rows={3}
              className="w-full resize-none rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-3 text-lg text-white outline-none transition-colors placeholder:text-white/30 focus:border-[#3B82F6]/50"
            />
          </div>

          {/* Submit */}
          <div className="form-row pt-8">
            <button
              onClick={() => void handleSubmit()}
              disabled={submitting}
              className="rounded-full bg-[#3B82F6] px-12 py-5 text-sm font-medium uppercase tracking-[0.2em] text-white transition-all hover:bg-[#2563EB] hover:shadow-[0_0_30px_rgba(59,130,246,0.3)] disabled:opacity-50"
            >
              {submitting ? "submitting..." : "sign up as mentor"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
