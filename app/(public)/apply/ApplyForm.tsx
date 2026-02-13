"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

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

const trackOptions: {
  id: Track;
  num: string;
  title: string;
  subtitle: string;
  desc: string;
}[] = [
  {
    id: "builder",
    num: "01",
    title: "I want to build something",
    subtitle: "builder",
    desc: "Ship a product, get 100 users, present at Demo Day.",
  },
  {
    id: "operator",
    num: "02",
    title: "I want AI-native skills",
    subtitle: "operator",
    desc: "Build a portfolio project, learn automation, showcase it.",
  },
];

/* ═══════════════════════════════════════════════════════════════
   STEP 1: TRACK SELECTION
   ═══════════════════════════════════════════════════════════════ */
function TrackSelection({ onSelect }: { onSelect: (track: Track) => void }) {
  const [hoveredTrack, setHoveredTrack] = useState<Track | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }
    gsap.fromTo(
      containerRef.current.querySelectorAll(".track-panel"),
      { opacity: 0, y: 40 },
      { opacity: 1, y: 0, stagger: 0.1, duration: 0.7, ease: "power3.out" },
    );
  }, []);

  return (
    <div className="min-h-screen bg-black px-6 pb-20 pt-28 md:px-0 md:pb-0 md:pt-0">
      <div className="mb-12 px-0 md:hidden">
        <p className="text-sm uppercase tracking-[0.2em] text-white/40">
          apply — spring 2026
        </p>
        <h1 className="mt-3 text-3xl font-bold text-white">
          which track is for you?
        </h1>
      </div>

      <div ref={containerRef} className="flex flex-col md:h-screen md:flex-row">
        {trackOptions.map((t) => {
          const isHovered = hoveredTrack === t.id;
          const otherHovered = hoveredTrack !== null && !isHovered;

          return (
            <button
              key={t.id}
              className={`track-panel group relative flex flex-1 cursor-pointer flex-col justify-end border-b border-white/[0.08] p-8 text-left transition-all duration-700 ease-out md:border-b-0 md:border-r md:border-white/[0.08] md:p-12 lg:p-16 ${
                isHovered
                  ? "md:flex-[2]"
                  : otherHovered
                    ? "md:flex-[0.7]"
                    : "md:flex-1"
              }`}
              onClick={() => onSelect(t.id)}
              onMouseEnter={() => setHoveredTrack(t.id)}
              onMouseLeave={() => setHoveredTrack(null)}
            >
              <div
                className={`absolute inset-0 transition-all duration-700 ${
                  isHovered
                    ? "bg-gradient-to-b from-white/[0.10] to-white/[0.03]"
                    : "bg-transparent"
                }`}
              />
              <div className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 md:right-8">
                <span
                  className={`select-none text-[8rem] font-bold leading-none transition-all duration-700 md:text-[12rem] lg:text-[16rem] ${
                    isHovered ? "text-white/[0.06]" : "text-white/[0.02]"
                  }`}
                >
                  {t.num}
                </span>
              </div>
              <div className="relative z-10">
                <span
                  className={`text-xs uppercase tracking-[0.2em] transition-colors duration-500 ${
                    isHovered ? "text-[#3B82F6]" : "text-white/40"
                  }`}
                >
                  {t.subtitle}
                </span>
                <h2
                  className={`mt-3 text-3xl font-bold transition-colors duration-500 md:text-4xl lg:text-5xl ${
                    isHovered ? "text-white" : "text-white/80"
                  }`}
                >
                  {t.title}
                </h2>
                <p
                  className={`mt-4 max-w-md text-base leading-relaxed transition-all duration-500 ${
                    isHovered
                      ? "text-white/60 md:mt-6 md:max-h-40 md:opacity-100"
                      : "text-white/40 md:max-h-0 md:opacity-0"
                  } md:overflow-hidden`}
                >
                  {t.desc}
                </p>
                <div
                  className={`mt-6 flex items-center gap-3 text-sm uppercase tracking-[0.15em] transition-all duration-500 ${
                    isHovered ? "text-[#3B82F6]" : "text-white/0"
                  }`}
                >
                  <span>select</span>
                  <span className="inline-block h-px w-8 bg-[#3B82F6]/40" />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   YES/NO BUTTON
   ═══════════════════════════════════════════════════════════════ */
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
        { label: "yes", val: true },
        { label: "no", val: false },
      ].map(({ label, val }) => (
        <button
          key={label}
          onClick={() => onChange(val)}
          className={`rounded-xl border px-6 py-2.5 text-sm transition-all ${
            value === val
              ? "border-[#3B82F6] bg-[#3B82F6] text-white"
              : "border-white/[0.08] text-white/60 hover:border-white/[0.15] hover:text-white/80"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   STEP 2: DETAILS FORM
   ═══════════════════════════════════════════════════════════════ */
function DetailsForm({
  track,
  onBack,
  onSubmit,
}: {
  track: Track;
  onBack: () => void;
  onSubmit: (data: FormData) => void;
}) {
  const trackInfo = trackOptions.find((t) => t.id === track)!;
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

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    onSubmit(form);
  };

  const inputClass = (field: string) =>
    `w-full bg-white/[0.04] border ${
      errors[field]
        ? "border-red-500/60"
        : "border-white/[0.08] focus:border-[#3B82F6]/50"
    } rounded-xl px-4 py-3 text-lg text-white outline-none transition-colors placeholder:text-white/30`;

  const updateDiag = (key: keyof DiagnosticAnswers, val: boolean) => {
    setForm({ ...form, diagnostics: { ...form.diagnostics, [key]: val } });
  };

  return (
    <div className="min-h-screen bg-black px-6 pb-20 pt-28 md:px-16 lg:px-24">
      <div className="max-w-2xl">
        <div className="form-row flex items-center gap-4">
          <button
            onClick={onBack}
            className="text-sm uppercase tracking-[0.15em] text-white/40 transition-colors hover:text-white/70"
          >
            ← back
          </button>
          <span className="text-white/[0.08]">|</span>
          <span className="text-sm uppercase tracking-[0.15em] text-[#3B82F6]">
            {trackInfo.subtitle}
          </span>
        </div>

        <h1 className="form-row mt-12 text-4xl font-bold tracking-tight text-white md:text-5xl">
          tell us about you.
        </h1>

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

          {/* School */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/50">
              school or organization
            </label>
            <input
              type="text"
              value={form.school}
              onChange={(e) => setForm({ ...form, school: e.target.value })}
              placeholder="optional"
              className={inputClass("school")}
            />
          </div>

          {/* Diagnostic questions */}
          <div className="form-row space-y-8 rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-8 backdrop-blur-sm">
            <p className="text-xs uppercase tracking-[0.2em] text-[#3B82F6]">
              quick diagnostic
            </p>
            <div>
              <label className="mb-2 block text-sm text-white/60">
                do you have an idea?
              </label>
              <YesNo
                value={form.diagnostics.hasIdea}
                onChange={(v) => updateDiag("hasIdea", v)}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-white/60">
                have you talked to potential users?
              </label>
              <YesNo
                value={form.diagnostics.talkedToUsers}
                onChange={(v) => updateDiag("talkedToUsers", v)}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-white/60">
                do you have a working product?
              </label>
              <YesNo
                value={form.diagnostics.hasProduct}
                onChange={(v) => updateDiag("hasProduct", v)}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-white/60">
                do you have real users?
              </label>
              <YesNo
                value={form.diagnostics.hasRealUsers}
                onChange={(v) => updateDiag("hasRealUsers", v)}
              />
            </div>
          </div>

          {/* Track-specific question */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/50">
              {track === "operator"
                ? "what AI skills are you most interested in? *"
                : "what do you want to build? *"}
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
                  ? "an idea, a hunch, or 'i don't know yet' — all valid"
                  : "automation, agents, vibe coding, GEO — what excites you?"
              }
              rows={4}
              className={`w-full resize-none rounded-xl bg-white/[0.04] border ${
                errors[track === "operator" ? "startupStatus" : "whatToBuild"]
                  ? "border-red-500/60"
                  : "border-white/[0.08] focus:border-[#3B82F6]/50"
              } px-4 py-3 text-lg text-white outline-none transition-colors placeholder:text-white/30`}
            />
          </div>

          {/* Why Buffalo Projects */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/50">
              why buffalo projects? *
            </label>
            <textarea
              value={form.whyBuffaloProjects}
              onChange={(e) => {
                setForm({ ...form, whyBuffaloProjects: e.target.value });
                setErrors({ ...errors, whyBuffaloProjects: false });
              }}
              placeholder="what are you hoping to get out of this?"
              rows={3}
              className={`w-full resize-none rounded-xl bg-white/[0.04] border ${
                errors["whyBuffaloProjects"]
                  ? "border-red-500/60"
                  : "border-white/[0.08] focus:border-[#3B82F6]/50"
              } px-4 py-3 text-lg text-white outline-none transition-colors placeholder:text-white/30`}
            />
          </div>

          {/* How did you hear */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/50">
              how did you hear about us?
            </label>
            <input
              type="text"
              value={form.heardAbout}
              onChange={(e) => setForm({ ...form, heardAbout: e.target.value })}
              placeholder="optional"
              className={inputClass("heardAbout")}
            />
          </div>

          {/* Preferred Days */}
          <div className="form-row">
            <label className="mb-4 block text-xs uppercase tracking-[0.2em] text-white/50">
              what days work best for weekly sessions? (select all that apply)
            </label>
            <div className="flex flex-wrap gap-3">
              {DAY_OPTIONS.map((day) => (
                <button
                  key={day}
                  onClick={() => toggleDay(day)}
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

          {/* Submit */}
          <div className="form-row pt-8">
            <button
              onClick={handleSubmit}
              className="rounded-full bg-[#3B82F6] px-12 py-5 text-sm font-medium uppercase tracking-[0.2em] text-white transition-all hover:bg-[#2563EB] hover:shadow-[0_0_30px_rgba(59,130,246,0.3)]"
            >
              submit application
            </button>
            <p className="mt-4 text-sm text-white/40">
              we&rsquo;ll be in touch before march 22.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SUCCESS STATE
   ═══════════════════════════════════════════════════════════════ */
function Success({ track }: { track: Track }) {
  const trackInfo = trackOptions.find((t) => t.id === track)!;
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
    <div className="flex min-h-screen items-center bg-black px-6 md:px-16 lg:px-24">
      <div ref={ref} className="max-w-2xl">
        <p className="text-sm uppercase tracking-[0.2em] text-[#3B82F6]">
          application received
        </p>
        <h1 className="mt-6 text-5xl font-bold tracking-tight text-white md:text-7xl">
          you&rsquo;re in the queue.
        </h1>
        <p className="mt-8 text-lg leading-relaxed text-white/60 md:text-xl">
          we got your application as a{" "}
          <span className="text-[#3B82F6]">{trackInfo.subtitle}</span>. pods get
          assigned the week of march 17. you&rsquo;ll hear from us before
          kickoff on march 22.
        </p>
        <p className="mt-4 text-lg text-white/60">
          in the meantime — start thinking about what you want to build. the
          people who show up with even a rough idea on day one get further.
        </p>
        <div className="mt-16">
          <Link
            href="/"
            className="text-sm uppercase tracking-[0.15em] text-white/40 transition-colors hover:text-[#3B82F6]"
          >
            ← back to home
          </Link>
        </div>
        <p className="mt-24 text-2xl text-white/10">🦬</p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN FORM CONTROLLER
   ═══════════════════════════════════════════════════════════════ */
export function ApplyForm() {
  const [step, setStep] = useState<"track" | "details" | "success">("track");
  const [track, setTrack] = useState<Track | null>(null);
  const [_submitting, setSubmitting] = useState(false);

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
      }
    } catch {
      // silently fail for now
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
