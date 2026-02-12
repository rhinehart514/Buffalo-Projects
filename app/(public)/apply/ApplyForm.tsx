"use client";

import { AnimatePresence, m } from "framer-motion";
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

const TRACKS: { id: Track; label: string; desc: string }[] = [
  {
    id: "pre-builder",
    label: "Pre-Builder",
    desc: "I want to build something but haven't started yet",
  },
  {
    id: "active-founder",
    label: "Active Founder",
    desc: "I'm already building a startup",
  },
  {
    id: "operator",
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
      return form.track === "active-founder" || !!form.whatToBuild;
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
      <m.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="py-16 text-center"
      >
        <h2 className="text-2xl font-bold text-black">Application received.</h2>
        <p className="mt-4 text-black/50">
          We&apos;ll be in touch before March 22.
        </p>
      </m.div>
    );
  }

  const TOTAL_STEPS = 4;

  return (
    <div>
      {/* Progress */}
      <div className="mb-10 flex gap-2">
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
          <div
            key={i}
            className={`h-0.5 flex-1 transition-colors duration-300 ${
              i <= step ? "bg-black" : "bg-black/10"
            }`}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <m.div
          key={step}
          variants={stepVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.25, ease: "easeInOut" }}
        >
          {step === 0 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-black">Who are you?</h2>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-black/60">
                  Name <span className="text-black">*</span>
                </label>
                <Input
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="Your full name"
                  className="border-black/10 bg-white text-black focus-visible:ring-black"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-black/60">
                  Email <span className="text-black">*</span>
                </label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  placeholder="you@example.com"
                  className="border-black/10 bg-white text-black focus-visible:ring-black"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-black/60">
                  School / Organization
                </label>
                <Input
                  value={form.school}
                  onChange={(e) => set("school", e.target.value)}
                  placeholder="e.g. University at Buffalo"
                  className="border-black/10 bg-white text-black focus-visible:ring-black"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-black/60">
                  Buffalo Connection <span className="text-black">*</span>
                </label>
                <Select
                  value={form.buffaloConnection}
                  onValueChange={(v) => set("buffaloConnection", v)}
                >
                  <SelectTrigger className="border-black/10 bg-white text-black focus:ring-black">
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

          {step === 1 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-black">
                What&apos;s your track?
              </h2>
              <div className="grid gap-3">
                {TRACKS.map((t) => (
                  <Card
                    key={t.id}
                    onClick={() => set("track", t.id)}
                    className={`cursor-pointer border p-6 transition-all ${
                      form.track === t.id
                        ? "border-black bg-black text-white"
                        : "border-black/10 bg-white text-black hover:border-black/30"
                    }`}
                  >
                    <p
                      className={`font-semibold ${form.track === t.id ? "text-white" : "text-black"}`}
                    >
                      {t.label}
                    </p>
                    <p
                      className={`mt-1 text-sm ${form.track === t.id ? "text-white/60" : "text-black/50"}`}
                    >
                      {t.desc}
                    </p>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-black">Tell us more</h2>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-black/60">
                  What do you want to build?{" "}
                  {form.track !== "active-founder" && (
                    <span className="text-black">*</span>
                  )}
                </label>
                <Textarea
                  value={form.whatToBuild}
                  onChange={(e) => set("whatToBuild", e.target.value)}
                  placeholder="Describe your idea, project, or the problem you want to solve…"
                  rows={4}
                  className="border-black/10 bg-white text-black focus-visible:ring-black"
                />
              </div>
              {form.track === "active-founder" && (
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-black/60">
                    Where is your startup right now?
                  </label>
                  <Textarea
                    value={form.startupStatus}
                    onChange={(e) => set("startupStatus", e.target.value)}
                    placeholder="Stage, traction, team, what you need…"
                    rows={3}
                    className="border-black/10 bg-white text-black focus-visible:ring-black"
                  />
                </div>
              )}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-black/60">
                  How did you hear about Buffalo Projects?
                </label>
                <Input
                  value={form.heardAbout}
                  onChange={(e) => set("heardAbout", e.target.value)}
                  placeholder="A friend, social media, event…"
                  className="border-black/10 bg-white text-black focus-visible:ring-black"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-black">
                Review your application
              </h2>
              <div className="space-y-4 border border-black/10 p-6 text-sm">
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
                  value={TRACKS.find((t) => t.id === form.track)?.label ?? ""}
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
              {error && <p className="text-sm text-red-600">{error}</p>}
            </div>
          )}
        </m.div>
      </AnimatePresence>

      {/* Navigation */}
      <div className="mt-10 flex justify-between">
        {step > 0 ? (
          <Button
            variant="outline"
            onClick={() => setStep((s) => s - 1)}
            className="border-black/20 text-black hover:bg-black/5"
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
            className="bg-black text-white hover:bg-black/80 disabled:opacity-30"
          >
            Continue
          </Button>
        ) : (
          <Button
            onClick={() => void handleSubmit()}
            disabled={submitting}
            className="bg-black text-white hover:bg-black/80 disabled:opacity-30"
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
      <span className="w-36 shrink-0 font-medium text-black">{label}</span>
      <span className="text-black/60 whitespace-pre-wrap">{value}</span>
    </div>
  );
}
