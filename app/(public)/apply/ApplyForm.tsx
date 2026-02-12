"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Track = "pre-builder" | "active-founder" | "operator";
type BuffaloConnection = "student" | "alumni" | "resident" | "remote";

interface FormData {
  name: string;
  email: string;
  school: string;
  buffaloConnection: BuffaloConnection | "";
  track: Track | "";
  whatToBuild: string;
  startupStatus: string;
  heardAbout: string;
}

const tracks: {
  id: Track;
  num: string;
  title: string;
  subtitle: string;
  desc: string;
  question: string;
}[] = [
  {
    id: "pre-builder",
    num: "01",
    title: "start something",
    subtitle: "pre-builder",
    desc: "you have an idea — or you want to find one. by week 10 you'll have validated a problem, built a solution, and pitched it at demo day.",
    question: "what do you want to build?",
  },
  {
    id: "active-founder",
    num: "02",
    title: "already building",
    subtitle: "active founder",
    desc: "you have a startup. maybe users, maybe revenue. you need the pod accountability, mentor access, and the demo day stage.",
    question: "where is your startup right now?",
  },
  {
    id: "operator",
    num: "03",
    title: "build where you are",
    subtitle: "operator builder",
    desc: "you're not starting a company. you're improving a process, tool, or system inside your organization. nurses, marketers, managers — operators who build.",
    question: "what do you want to improve?",
  },
];

/* ═══════════════════════════════════════════════════════════════
   STEP 1: TRACK SELECTION — full-screen interactive panels
   ═══════════════════════════════════════════════════════════════ */
function TrackSelection({
  onSelect,
}: {
  onSelect: (track: Track) => void;
}) {
  const [hoveredTrack, setHoveredTrack] = useState<Track | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    gsap.fromTo(
      containerRef.current.querySelectorAll(".track-panel"),
      { opacity: 0, y: 40 },
      { opacity: 1, y: 0, stagger: 0.1, duration: 0.7, ease: "power3.out" },
    );
  }, []);

  return (
    <div className="min-h-screen bg-black px-6 pb-20 pt-28 md:px-0 md:pb-0 md:pt-0">
      <div className="mb-12 px-0 md:hidden">
        <p className="text-sm uppercase tracking-[0.2em] text-white/30">
          apply — spring 2026
        </p>
        <h1 className="mt-3 text-3xl font-bold text-white">
          which one are you?
        </h1>
      </div>

      {/* Desktop: three tall panels side by side */}
      <div
        ref={containerRef}
        className="flex flex-col md:h-screen md:flex-row"
      >
        {tracks.map((t) => {
          const isHovered = hoveredTrack === t.id;
          const otherHovered = hoveredTrack !== null && !isHovered;

          return (
            <button
              key={t.id}
              className={`track-panel group relative flex flex-1 cursor-pointer flex-col justify-end border-b border-white/5 p-8 text-left transition-all duration-700 ease-out md:border-b-0 md:border-r md:p-12 lg:p-16 ${
                isHovered ? "md:flex-[2]" : otherHovered ? "md:flex-[0.7]" : "md:flex-1"
              }`}
              onClick={() => onSelect(t.id)}
              onMouseEnter={() => setHoveredTrack(t.id)}
              onMouseLeave={() => setHoveredTrack(null)}
            >
              {/* Background fill on hover */}
              <div
                className={`absolute inset-0 transition-all duration-700 ${
                  isHovered ? "bg-white/[0.06]" : "bg-transparent"
                }`}
              />

              {/* Giant number background */}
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
                    isHovered ? "text-white/50" : "text-white/20"
                  }`}
                >
                  {t.subtitle}
                </span>

                <h2
                  className={`mt-3 text-3xl font-bold transition-colors duration-500 md:text-4xl lg:text-5xl ${
                    isHovered ? "text-white" : "text-white/70"
                  }`}
                >
                  {t.title}
                </h2>

                <p
                  className={`mt-4 max-w-md text-base leading-relaxed transition-all duration-500 ${
                    isHovered
                      ? "text-white/50 md:mt-6 md:max-h-40 md:opacity-100"
                      : "text-white/30 md:max-h-0 md:opacity-0"
                  } md:overflow-hidden`}
                >
                  {t.desc}
                </p>

                {/* Click indicator */}
                <div
                  className={`mt-6 flex items-center gap-3 text-sm uppercase tracking-[0.15em] transition-all duration-500 ${
                    isHovered ? "text-white/60" : "text-white/0"
                  }`}
                >
                  <span>select</span>
                  <span className="inline-block h-px w-8 bg-white/40" />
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
   STEP 2: DETAILS FORM — clean, minimal, dark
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
  const trackInfo = tracks.find((t) => t.id === track)!;
  const formRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState<FormData>({
    name: "",
    email: "",
    school: "",
    buffaloConnection: "",
    track,
    whatToBuild: "",
    startupStatus: "",
    heardAbout: "",
  });

  const [errors, setErrors] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!formRef.current) return;
    gsap.fromTo(
      formRef.current.querySelectorAll(".form-row"),
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, stagger: 0.06, duration: 0.5, ease: "power3.out" },
    );
  }, []);

  const handleSubmit = () => {
    const newErrors: Record<string, boolean> = {};
    if (!form.name.trim()) newErrors.name = true;
    if (!form.email.trim() || !form.email.includes("@")) newErrors.email = true;
    if (track !== "active-founder" && !form.whatToBuild.trim())
      newErrors.whatToBuild = true;
    if (track === "active-founder" && !form.startupStatus.trim())
      newErrors.startupStatus = true;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    onSubmit(form);
  };

  const inputClass = (field: string) =>
    `w-full bg-transparent border-b ${
      errors[field] ? "border-red-500/60" : "border-white/10 focus:border-white/40"
    } py-3 text-lg text-white outline-none transition-colors placeholder:text-white/20`;

  return (
    <div className="min-h-screen bg-black px-6 pb-20 pt-28 md:px-16 lg:px-24">
      <div className="max-w-2xl">
        {/* Back + Track indicator */}
        <div className="form-row flex items-center gap-4">
          <button
            onClick={onBack}
            className="text-sm uppercase tracking-[0.15em] text-white/30 transition-colors hover:text-white/60"
          >
            ← back
          </button>
          <span className="text-white/10">|</span>
          <span className="text-sm uppercase tracking-[0.15em] text-white/30">
            {trackInfo.subtitle}
          </span>
        </div>

        <h1 className="form-row mt-12 text-4xl font-bold text-white md:text-5xl">
          tell us about you.
        </h1>

        <div ref={formRef} className="mt-16 space-y-10">
          {/* Name */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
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
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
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

          {/* School / Org */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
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

          {/* Buffalo Connection */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
              buffalo connection
            </label>
            <div className="flex flex-wrap gap-3 pt-2">
              {(
                [
                  ["student", "student"],
                  ["alumni", "alumni"],
                  ["resident", "resident"],
                  ["remote", "remote / other"],
                ] as [BuffaloConnection, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setForm({ ...form, buffaloConnection: val })}
                  className={`border px-5 py-2.5 text-sm transition-all ${
                    form.buffaloConnection === val
                      ? "border-white bg-white text-black"
                      : "border-white/10 text-white/40 hover:border-white/30 hover:text-white/70"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Track-specific question */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
              {trackInfo.question} {track !== "active-founder" ? "*" : "*"}
            </label>
            <textarea
              value={
                track === "active-founder" ? form.startupStatus : form.whatToBuild
              }
              onChange={(e) => {
                if (track === "active-founder") {
                  setForm({ ...form, startupStatus: e.target.value });
                  setErrors({ ...errors, startupStatus: false });
                } else {
                  setForm({ ...form, whatToBuild: e.target.value });
                  setErrors({ ...errors, whatToBuild: false });
                }
              }}
              placeholder={
                track === "pre-builder"
                  ? "an idea, a hunch, or 'i don't know yet' — all valid"
                  : track === "active-founder"
                    ? "what you've built, how many users, what's next"
                    : "the problem, who it affects, your idea for fixing it"
              }
              rows={4}
              className={`w-full resize-none bg-transparent border-b ${
                errors[track === "active-founder" ? "startupStatus" : "whatToBuild"]
                  ? "border-red-500/60"
                  : "border-white/10 focus:border-white/40"
              } py-3 text-lg text-white outline-none transition-colors placeholder:text-white/20`}
            />
          </div>

          {/* How did you hear */}
          <div className="form-row">
            <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-white/30">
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

          {/* Submit */}
          <div className="form-row pt-8">
            <button
              onClick={handleSubmit}
              className="group relative inline-block overflow-hidden border border-white px-12 py-5 text-sm font-medium uppercase tracking-[0.2em] text-white transition-colors hover:bg-white hover:text-black"
            >
              submit application
            </button>
            <p className="mt-4 text-sm text-white/20">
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
  const trackInfo = tracks.find((t) => t.id === track)!;
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    gsap.fromTo(
      ref.current.children,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, stagger: 0.1, duration: 0.6, ease: "power3.out" },
    );
  }, []);

  return (
    <div className="flex min-h-screen items-center bg-black px-6 md:px-16 lg:px-24">
      <div ref={ref} className="max-w-2xl">
        <p className="text-sm uppercase tracking-[0.2em] text-white/30">
          application received
        </p>
        <h1 className="mt-6 text-5xl font-bold text-white md:text-7xl">
          you&rsquo;re in the queue.
        </h1>
        <p className="mt-8 text-lg leading-relaxed text-white/40 md:text-xl">
          we got your application as a{" "}
          <span className="text-white/70">{trackInfo.subtitle}</span>. pods get
          assigned the week of march 16. you&rsquo;ll hear from us before
          kickoff on march 22.
        </p>
        <p className="mt-4 text-lg text-white/40">
          in the meantime — start thinking about what you want to build. the
          people who show up with even a rough idea on day one get further.
        </p>
        <div className="mt-16">
          <Link
            href="/"
            className="text-sm uppercase tracking-[0.15em] text-white/30 transition-colors hover:text-white/60"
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
        onSubmit={handleSubmit}
      />
    );
  }

  return <TrackSelection onSelect={handleTrackSelect} />;
}
