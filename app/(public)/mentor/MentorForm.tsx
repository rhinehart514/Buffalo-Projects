"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import {
  AvailabilityCalendar,
  type AvailabilityEntry,
} from "./AvailabilityCalendar";

const SESSION_TYPES = [
  "One-time Mentor Day",
  "Recurring Mentor Days",
  "Daily office hours support",
];

interface FormData {
  name: string;
  email: string;
  linkedin: string;
  expertise: string;
  sessionTypes: string[];
  availability: AvailabilityEntry[];
  notes: string;
}

export function MentorForm() {
  const [form, setForm] = useState<FormData>({
    name: "",
    email: "",
    linkedin: "",
    expertise: "",
    sessionTypes: [],
    availability: [],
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
        : "border-white/[0.06] focus:border-blue-400/60"
    } py-3 text-white outline-none transition-colors placeholder:text-white/20`;

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center px-6 md:px-12 lg:px-20">
        <div ref={successRef} className="max-w-2xl">
          <p className="font-mono text-xs tracking-[0.3em] uppercase text-blue-400">
            Mentor signup
          </p>
          <h1 className="mt-6 text-4xl md:text-6xl font-bold tracking-tight text-white">
            You&rsquo;re in.
          </h1>
          <p className="mt-8 text-base md:text-lg leading-relaxed text-white/35">
            We&rsquo;ll reach out to talk through your Mentor Day topic and get
            it on the calendar.
          </p>
          <div className="mt-16">
            <Link
              href="/"
              className="text-sm text-white/25 hover:text-blue-400 transition-colors"
            >
              ← Back to home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div className="max-w-2xl">
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-white">
          Run a Mentor Day.
        </h1>
        <p className="mt-4 text-base md:text-lg leading-relaxed text-white/35">
          Mentor Days are occasional opt-in sessions on niche topics. You pitch
          the topic, you run the day. We handle the audience.
        </p>

        <div ref={formRef} className="mt-16 space-y-10">
          <div className="form-row">
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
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
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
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
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-white/15">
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
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
              What are you good at?
            </label>
            <textarea
              value={form.expertise}
              onChange={(e) => setForm({ ...form, expertise: e.target.value })}
              placeholder="What would your Mentor Day be about? (e.g. VC day, international student adapting, OpenClaw setups)"
              rows={4}
              className="w-full resize-none bg-transparent border-b border-white/[0.06] py-3 text-white outline-none transition-colors placeholder:text-white/20 focus:border-blue-400/60"
            />
          </div>

          <div className="form-row">
            <label className="mb-4 block font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
              Session type
            </label>
            <div className="flex flex-wrap gap-3">
              {SESSION_TYPES.map((type) => (
                <button
                  key={type}
                  onClick={() => toggleSessionType(type)}
                  className={`rounded-full border px-5 py-2 text-sm transition-all ${
                    form.sessionTypes.includes(type)
                      ? "border-blue-500 bg-blue-500 text-white"
                      : "border-white/[0.06] text-white/35 hover:border-white/[0.12]"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row">
            <label className="mb-4 block font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
              When are you available?
            </label>
            <AvailabilityCalendar
              value={form.availability}
              onChange={(availability) => setForm({ ...form, availability })}
            />
          </div>

          <div className="form-row">
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-white/15">
              Anything else?
            </label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional"
              rows={3}
              className="w-full resize-none bg-transparent border-b border-white/[0.06] py-3 text-white outline-none transition-colors placeholder:text-white/20 focus:border-blue-400/60"
            />
          </div>

          <div className="form-row pt-8">
            <button
              onClick={() => void handleSubmit()}
              disabled={submitting}
              className="bg-blue-500 text-white px-10 py-3.5 rounded-full text-sm font-medium hover:brightness-110 transition-all disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Sign Up as Mentor"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
