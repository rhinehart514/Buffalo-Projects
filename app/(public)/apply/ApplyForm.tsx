"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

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

const TRACKS: { id: Track; emoji: string; label: string; desc: string }[] = [
  {
    id: "pre-builder",
    emoji: "🌱",
    label: "Pre-Builder",
    desc: "I want to build something but haven't started yet",
  },
  {
    id: "active-founder",
    emoji: "🔥",
    label: "Active Founder",
    desc: "I'm already building a startup",
  },
  {
    id: "operator",
    emoji: "⚙️",
    label: "Operator",
    desc: "I want to build something where I already am",
  },
];

const stepVariants = {
  enter: { opacity: 0, x: 40 },
  center: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -40 },
};

export function ApplyForm() {
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState<FormData>({
    name: "",
    email: "",
    school: "",
    buffaloConnection: "",
    track: "",
    whatToBuild: "",
    startupStatus: "",
    heardAbout: "",
  });

  const set = (field: keyof FormData, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const canAdvance = (): boolean => {
    if (step === 0) {
      return !!form.name && !!form.email && !!form.buffaloConnection;
    }
    if (step === 1) {
      return !!form.track;
    }
    if (step === 2) {
      if (form.track === "active-founder") {
        return true;
      }
      return !!form.whatToBuild;
    }
    return true;
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Something went wrong");
      }
      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-2xl border border-[#2C5F2D]/20 bg-white p-8 text-center shadow-sm"
      >
        <div className="mb-4 text-5xl">🦬</div>
        <h2 className="text-2xl font-bold text-[#2C5F2D]">
          Application received!
        </h2>
        <p className="mt-3 text-[#4a4a4a]">
          We&apos;ll be in touch before March 22.
        </p>
      </motion.div>
    );
  }

  const TOTAL_STEPS = 4;

  return (
    <div>
      {/* Progress */}
      <div className="mb-8 flex gap-2">
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
              i <= step ? "bg-[#2C5F2D]" : "bg-[#2C5F2D]/15"
            }`}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          variants={stepVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.25, ease: "easeInOut" }}
        >
          {/* Step 0: Who are you? */}
          {step === 0 && (
            <div className="space-y-5">
              <h2 className="text-xl font-semibold text-[#2C5F2D]">
                Who are you?
              </h2>
              <div className="space-y-3">
                <label className="block text-sm font-medium text-[#4a4a4a]">
                  Name <span className="text-[#C1440E]">*</span>
                </label>
                <Input
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="Your full name"
                  className="border-[#2C5F2D]/20 bg-white focus-visible:ring-[#2C5F2D]"
                />
              </div>
              <div className="space-y-3">
                <label className="block text-sm font-medium text-[#4a4a4a]">
                  Email <span className="text-[#C1440E]">*</span>
                </label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  placeholder="you@example.com"
                  className="border-[#2C5F2D]/20 bg-white focus-visible:ring-[#2C5F2D]"
                />
              </div>
              <div className="space-y-3">
                <label className="block text-sm font-medium text-[#4a4a4a]">
                  School / Organization
                </label>
                <Input
                  value={form.school}
                  onChange={(e) => set("school", e.target.value)}
                  placeholder="e.g. University at Buffalo"
                  className="border-[#2C5F2D]/20 bg-white focus-visible:ring-[#2C5F2D]"
                />
              </div>
              <div className="space-y-3">
                <label className="block text-sm font-medium text-[#4a4a4a]">
                  Buffalo Connection <span className="text-[#C1440E]">*</span>
                </label>
                <Select
                  value={form.buffaloConnection}
                  onValueChange={(v) => set("buffaloConnection", v)}
                >
                  <SelectTrigger className="border-[#2C5F2D]/20 bg-white focus:ring-[#2C5F2D]">
                    <SelectValue placeholder="Select your connection" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="alumni">Alumni</SelectItem>
                    <SelectItem value="resident">Resident</SelectItem>
                    <SelectItem value="remote">Remote / Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Step 1: Track */}
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-xl font-semibold text-[#2C5F2D]">
                What&apos;s your track?
              </h2>
              <div className="grid gap-4">
                {TRACKS.map((t) => (
                  <Card
                    key={t.id}
                    onClick={() => set("track", t.id)}
                    className={`cursor-pointer border-2 p-5 transition-all ${
                      form.track === t.id
                        ? "border-[#2C5F2D] bg-[#2C5F2D]/5 shadow-md"
                        : "border-[#2C5F2D]/15 bg-white hover:border-[#2C5F2D]/40"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <span className="text-3xl">{t.emoji}</span>
                      <div>
                        <p className="font-semibold text-[#1a1a1a]">
                          {t.label}
                        </p>
                        <p className="mt-1 text-sm text-[#4a4a4a]">{t.desc}</p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Tell us more */}
          {step === 2 && (
            <div className="space-y-5">
              <h2 className="text-xl font-semibold text-[#2C5F2D]">
                Tell us more
              </h2>
              <div className="space-y-3">
                <label className="block text-sm font-medium text-[#4a4a4a]">
                  What do you want to build?{" "}
                  {form.track !== "active-founder" && (
                    <span className="text-[#C1440E]">*</span>
                  )}
                </label>
                <Textarea
                  value={form.whatToBuild}
                  onChange={(e) => set("whatToBuild", e.target.value)}
                  placeholder="Describe your idea, project, or the problem you want to solve…"
                  rows={4}
                  className="border-[#2C5F2D]/20 bg-white focus-visible:ring-[#2C5F2D]"
                />
              </div>
              {form.track === "active-founder" && (
                <div className="space-y-3">
                  <label className="block text-sm font-medium text-[#4a4a4a]">
                    Where is your startup right now?
                  </label>
                  <Textarea
                    value={form.startupStatus}
                    onChange={(e) => set("startupStatus", e.target.value)}
                    placeholder="Stage, traction, team, what you need…"
                    rows={3}
                    className="border-[#2C5F2D]/20 bg-white focus-visible:ring-[#2C5F2D]"
                  />
                </div>
              )}
              <div className="space-y-3">
                <label className="block text-sm font-medium text-[#4a4a4a]">
                  How did you hear about Buffalo Projects?
                </label>
                <Input
                  value={form.heardAbout}
                  onChange={(e) => set("heardAbout", e.target.value)}
                  placeholder="A friend, social media, event…"
                  className="border-[#2C5F2D]/20 bg-white focus-visible:ring-[#2C5F2D]"
                />
              </div>
            </div>
          )}

          {/* Step 3: Confirmation */}
          {step === 3 && (
            <div className="space-y-5">
              <h2 className="text-xl font-semibold text-[#2C5F2D]">
                Review your application
              </h2>
              <div className="rounded-xl border border-[#2C5F2D]/15 bg-white p-6 space-y-3 text-sm">
                <Row label="Name" value={form.name} />
                <Row label="Email" value={form.email} />
                {form.school && (
                  <Row label="School / Org" value={form.school} />
                )}
                <Row
                  label="Buffalo Connection"
                  value={form.buffaloConnection}
                />
                <Row
                  label="Track"
                  value={
                    TRACKS.find((t) => t.id === form.track)
                      ? `${TRACKS.find((t) => t.id === form.track)!.emoji} ${TRACKS.find((t) => t.id === form.track)!.label}`
                      : ""
                  }
                />
                {form.whatToBuild && (
                  <Row label="What to build" value={form.whatToBuild} />
                )}
                {form.startupStatus && (
                  <Row label="Startup status" value={form.startupStatus} />
                )}
                {form.heardAbout && (
                  <Row label="Heard about us" value={form.heardAbout} />
                )}
              </div>
              {error && <p className="text-sm text-[#C1440E]">{error}</p>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Navigation */}
      <div className="mt-8 flex justify-between">
        {step > 0 ? (
          <Button
            variant="outline"
            onClick={() => setStep((s) => s - 1)}
            className="border-[#2C5F2D]/30 text-[#2C5F2D] hover:bg-[#2C5F2D]/5"
          >
            Back
          </Button>
        ) : (
          <div />
        )}
        {step < 3 ? (
          <Button
            onClick={() => setStep((s) => s + 1)}
            disabled={!canAdvance()}
            className="bg-[#2C5F2D] text-white hover:bg-[#234A23] disabled:opacity-40"
          >
            Continue
          </Button>
        ) : (
          <Button
            onClick={() => void handleSubmit()}
            disabled={submitting}
            className="bg-[#C1440E] text-white hover:bg-[#A33A0C] disabled:opacity-40"
          >
            {submitting ? "Submitting…" : "Submit Application"}
          </Button>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <span className="w-36 shrink-0 font-medium text-[#2C5F2D]">{label}</span>
      <span className="text-[#4a4a4a] whitespace-pre-wrap">{value}</span>
    </div>
  );
}
