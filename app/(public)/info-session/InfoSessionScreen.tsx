"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";

type Interest = "participant" | "mentor";

const INFO_SESSION_URL =
  "https://buffalo.zoom.us/j/94299133646?pwd=eAWIRUIc1USYqGLk3b6aEcO1Aq2FAw.1";

const INFO_SESSIONS_OVER = new Date() > new Date("2026-03-11T23:59:59-05:00");
const APPS_CLOSE_DATE = new Date("2026-03-14T23:59:59-05:00");
const APPS_CLOSED = new Date() > APPS_CLOSE_DATE;

function PostInfoSessionView() {
  if (APPS_CLOSED) {
    return (
      <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
            Buffalo Projects
          </p>
          <h1 className="mt-4 text-4xl md:text-6xl font-bold tracking-tight text-white">
            Applications are closed.
          </h1>
          <p className="mt-6 text-base md:text-lg leading-relaxed text-white/35">
            Cohort 1 kicks off March 22. Stay tuned for what comes next.
          </p>
          <div className="mt-10">
            <Link
              href="/"
              className="text-sm text-white/30 transition-colors hover:text-white/60"
            >
              ← Back home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div className="max-w-2xl">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
          Buffalo Projects
        </p>
        <h1 className="mt-4 text-4xl md:text-6xl font-bold tracking-tight text-white">
          Applications are open.
        </h1>
        <p className="mt-6 text-base md:text-lg leading-relaxed text-white/35">
          Info sessions are over, but you can still apply. Applications close{" "}
          <strong className="text-white">March 14</strong>. Cohort 1 kicks off
          March 22.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link
            href="/apply"
            className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white transition-all hover:brightness-110"
          >
            Apply for Cohort 1 <span aria-hidden>→</span>
          </Link>
          <Link
            href="/curriculum"
            className="text-sm text-white/30 transition-colors hover:text-white/60"
          >
            Preview draft curriculum
          </Link>
        </div>
      </div>
    </div>
  );
}

export function InfoSessionScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [interest, setInterest] = useState<Interest | "">("");
  const [thoughts, setThoughts] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // After info sessions are over, show a different view
  if (INFO_SESSIONS_OVER) {
    return <PostInfoSessionView />;
  }

  const isValidEmail = (value: string) => /.+@.+\..+/.test(value);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }

    if (!isValidEmail(email)) {
      setError("Please enter a valid email.");
      return;
    }

    if (!interest) {
      setError("Please choose mentor or participant.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/info-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, interest, thoughts }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(data?.error ?? "Could not submit. Please try again.");
        return;
      }

      setSuccess(true);
    } catch {
      setError("Could not submit. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-[0.3em] uppercase text-blue-400">
            You&apos;re on the list
          </p>
          <h1 className="mt-6 text-4xl md:text-6xl font-bold tracking-tight text-white">
            Nice. See you at the info session.
          </h1>
          <p className="mt-6 text-base md:text-lg leading-relaxed text-white/35">
            We saved your interest as{" "}
            {interest === "mentor" ? "mentor" : "participant"}. Sessions are{" "}
            <strong className="text-white">March 4 and March 11</strong> —
            we&apos;ll send you the Zoom details.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <a
              href={INFO_SESSION_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white transition-all hover:brightness-110"
            >
              Join Zoom session <span aria-hidden>↗</span>
            </a>
            <Link
              href="/"
              className="text-sm text-white/30 transition-colors hover:text-white/60"
            >
              Back home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div className="max-w-2xl">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
          Buffalo Projects · Info Session
        </p>
        <h1 className="mt-4 text-4xl md:text-6xl font-bold tracking-tight text-white">
          Co-design what we build next.
        </h1>
        <p className="mt-6 text-base md:text-lg leading-relaxed text-white/35">
          Bring your pain points, workflow ideas, and what your community
          actually needs. We use these sessions to shape cohort direction and
          tooling priorities.
        </p>
        <p className="mt-4 font-mono text-xs tracking-[0.2em] uppercase text-blue-400/60">
          Sessions: March 4 &amp; March 11 — sign up and we&apos;ll send you
          details.
        </p>
        <p className="mt-3 text-sm text-white/45">
          Drop your thoughts below so we can shape the roadmap with the
          community.
        </p>

        <form
          onSubmit={(event) => void onSubmit(event)}
          className="mt-12 space-y-8"
        >
          <div>
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
              Name
            </label>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="w-full border-b border-white/[0.08] bg-transparent py-3 text-white outline-none transition-colors placeholder:text-white/20 focus:border-blue-400/60"
              placeholder="Your full name"
              autoComplete="name"
            />
          </div>

          <div>
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full border-b border-white/[0.08] bg-transparent py-3 text-white outline-none transition-colors placeholder:text-white/20 focus:border-blue-400/60"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>

          <div>
            <label className="mb-3 block font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
              I&apos;m joining as
            </label>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setInterest("participant")}
                className={`rounded-full border px-5 py-2 text-sm transition-all ${
                  interest === "participant"
                    ? "border-blue-500 bg-blue-500 text-white"
                    : "border-white/[0.08] text-white/50 hover:border-white/[0.16]"
                }`}
              >
                Participating
              </button>
              <button
                type="button"
                onClick={() => setInterest("mentor")}
                className={`rounded-full border px-5 py-2 text-sm transition-all ${
                  interest === "mentor"
                    ? "border-blue-500 bg-blue-500 text-white"
                    : "border-white/[0.08] text-white/50 hover:border-white/[0.16]"
                }`}
              >
                Mentoring
              </button>
            </div>
          </div>

          <div>
            <label className="mb-2 block font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
              Thoughts for the roadmap (optional)
            </label>
            <textarea
              value={thoughts}
              onChange={(event) => setThoughts(event.target.value)}
              className="w-full resize-none border border-white/[0.08] bg-transparent px-3 py-3 text-white outline-none transition-colors placeholder:text-white/20 focus:border-blue-400/60"
              placeholder="What should Buffalo build, prioritize, or improve next?"
              rows={4}
            />
          </div>

          {error ? <p className="text-sm text-red-400">{error}</p> : null}

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-7 py-3 text-sm font-medium text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Save my spot"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
