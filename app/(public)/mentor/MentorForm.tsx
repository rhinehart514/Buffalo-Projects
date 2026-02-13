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
    `w-full bg-transparent border-b ${
      errors[field]
        ? "border-red-500/60"
        : "border-white/[0.1] focus:border-[#3B82F6]/60"
    } py-3 text-white outline-none transition-colors placeholder:text-white/30`;

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center bg-black px-6">
        <div ref={successRef} className="mx-auto max-w-2xl">
          <p className="text-sm uppercase tracking-wider text-[#3B82F6]">
            Mentor signup
          </p>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white md:text-6xl">
            You&rsquo;re in.
          </h1>
          <p className="mt-8 text-lg leading-relaxed text-white/60">
            We&rsquo;ll reach out to schedule your first session. Thanks for
            volunteering your expertise.
          </p>
          <div className="mt-16">
            <Link
              href="/"
              className="text-sm text-white/40 transition-colors hover:text-[#3B82F6]"
            >
              ← Back to home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black px-6 pb-32 pt-32">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-4xl font-semibold tracking-tight text-white md:text-6xl">
          Teach what you know.
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-white/60">
          Volunteer to lead workshops. Pick your topic. Set your schedule.
        </p>

        <div ref={formRef} className="mt-16 space-y-10">
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-wider text-white/40">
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
              autoFocus
            />
          </div>

          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-wider text-white/40">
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
            />
          </div>

          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-wider text-white/40">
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
            <label className="mb-2 block text-xs uppercase tracking-wider text-white/40">
              What are you good at?
            </label>
            <textarea
              value={form.expertise}
              onChange={(e) => setForm({ ...form, expertise: e.target.value })}
              placeholder="Topics you could teach a workshop on"
              rows={4}
              className="w-full resize-none bg-transparent border-b border-white/[0.1] py-3 text-white outline-none transition-colors placeholder:text-white/30 focus:border-[#3B82F6]/60"
            />
          </div>

          <div className="form-row">
            <label className="mb-4 block text-xs uppercase tracking-wider text-white/40">
              Session type
            </label>
            <div className="flex flex-wrap gap-3">
              {SESSION_TYPES.map((type) => (
                <button
                  key={type}
                  onClick={() => toggleItem("sessionTypes", type)}
                  className={`rounded-full border px-5 py-2 text-sm transition-all ${
                    form.sessionTypes.includes(type)
                      ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                      : "border-white/[0.1] text-white/60 hover:border-white/[0.15]"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row">
            <label className="mb-4 block text-xs uppercase tracking-wider text-white/40">
              Preferred days
            </label>
            <div className="flex flex-wrap gap-3">
              {DAY_OPTIONS.map((day) => (
                <button
                  key={day}
                  onClick={() => toggleItem("preferredDays", day)}
                  className={`rounded-full border px-5 py-2 text-sm transition-all ${
                    form.preferredDays.includes(day)
                      ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                      : "border-white/[0.1] text-white/60 hover:border-white/[0.15]"
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-wider text-white/40">
              Anything else?
            </label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional"
              rows={3}
              className="w-full resize-none bg-transparent border-b border-white/[0.1] py-3 text-white outline-none transition-colors placeholder:text-white/30 focus:border-[#3B82F6]/60"
            />
          </div>

          <div className="form-row pt-8">
            <button
              onClick={() => void handleSubmit()}
              disabled={submitting}
              className="rounded-full bg-[#3B82F6] px-10 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#2563EB] disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Sign Up as Mentor"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
