"use client";

import { useState, type FormEvent } from "react";
import { z } from "zod";

import { YEAR_LABELS, WORK_MODE_LABELS } from "./labels";

import { Button } from "@/components/ui/Button";
import { NativeSelect } from "@/components/ui/Select";
import { FACT_WORK_MODES } from "@/jobs/schema";
import { SCHOOL_YEARS, type SchoolYear } from "@/jobs/schoolYears";
import type { StudyAreaSlug } from "@/jobs/studyAreas";

const MatchResponseSchema = z.object({
  matches: z.array(
    z.object({
      opportunity: z.object({
        track: z.enum(["internship", "early-career"]),
        evidence: z.string(),
      }),
      why: z.object({
        skills: z.array(
          z.object({ label: z.string(), postingQuote: z.string() }),
        ),
      }),
      job: z.object({
        title: z.string().nullable(),
        employer: z.string().nullable(),
        url: z.string().nullable(),
        applicationUrl: z.string().nullable(),
      }),
    }),
  ),
  coverage: z.object({ consideredCount: z.number() }),
});
type MatchResponse = z.infer<typeof MatchResponseSchema>;

const yearSchema = z.enum(SCHOOL_YEARS);
const workModeSchema = z.enum(FACT_WORK_MODES);

export function MatchPicker({
  areas,
}: {
  areas: ReadonlyArray<{ slug: StudyAreaSlug; label: string }>;
}) {
  const [year, setYear] = useState<SchoolYear>("junior");
  const [picked, setPicked] = useState<StudyAreaSlug[]>([]);
  const [workMode, setWorkMode] = useState<string>("any");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<MatchResponse | null>(null);

  function toggle(slug: StudyAreaSlug) {
    setPicked((current) =>
      current.includes(slug)
        ? current.filter((value) => value !== slug)
        : [...current, slug],
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const mode = workModeSchema.safeParse(workMode);
    try {
      const response = await fetch("/api/internships/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year,
          areas: picked,
          workModes: mode.success ? [mode.data] : [],
          limit: 12,
        }),
      });
      if (!response.ok) {
        setError("Matching is unavailable right now. Try again in a minute.");
        return;
      }
      setResult(MatchResponseSchema.parse(await response.json()));
    } catch {
      setError("Matching is unavailable right now. Try again in a minute.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-8">
      <form
        onSubmit={(event) => void submit(event)}
        className="grid gap-6 rounded-lg border border-border p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-[14px]">
            <span className="font-medium">Where you are in school</span>
            <NativeSelect
              value={year}
              onChange={(event) => {
                const parsed = yearSchema.safeParse(event.target.value);
                if (parsed.success) {
                  setYear(parsed.data);
                }
              }}
            >
              {SCHOOL_YEARS.map((value) => (
                <option key={value} value={value}>
                  {YEAR_LABELS[value]}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="grid gap-2 text-[14px]">
            <span className="font-medium">Where you can work</span>
            <NativeSelect
              value={workMode}
              onChange={(event) => setWorkMode(event.target.value)}
            >
              <option value="any">Anywhere</option>
              {FACT_WORK_MODES.map((value) => (
                <option key={value} value={value}>
                  {WORK_MODE_LABELS[value]}
                </option>
              ))}
            </NativeSelect>
          </label>
        </div>
        <fieldset>
          <legend className="text-[14px] font-medium">
            What you study (pick any, or none for everything)
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {areas.map((area) => {
              const on = picked.includes(area.slug);
              return (
                <button
                  key={area.slug}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(area.slug)}
                  className={`rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
                    on
                      ? "border-foreground bg-foreground text-background"
                      : "border-border hover:border-foreground"
                  }`}
                >
                  {area.label}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div>
          <Button
            type="submit"
            status={pending ? "pending" : "idle"}
            disabled={pending}
          >
            Show my matches
          </Button>
        </div>
      </form>

      {error ? (
        <p role="alert" className="mt-6 text-[14px]">
          {error}
        </p>
      ) : null}

      {result ? (
        <div role="status" className="mt-8">
          <p className="text-[14px] text-foreground-secondary">
            {result.matches.length === 0
              ? "Nothing open in those sections yet. Check back soon, or widen your picks."
              : `Showing ${result.matches.length} of ${result.coverage.consideredCount}.`}
          </p>
          <ul className="mt-4 grid gap-3">
            {result.matches.map((match, index) => {
              const href = match.job.url ?? match.job.applicationUrl;
              return (
                <li
                  key={`${match.job.title}-${index}`}
                  className="rounded-lg border border-border p-5"
                >
                  <p className="text-[12px] uppercase tracking-wide text-foreground-secondary">
                    {match.opportunity.track === "internship"
                      ? "Internship"
                      : "First job"}
                  </p>
                  <h3 className="mt-1 text-[16px] font-semibold">
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        {match.job.title}
                      </a>
                    ) : (
                      match.job.title
                    )}
                  </h3>
                  <p className="mt-1 text-[14px] text-foreground-secondary">
                    {match.job.employer}
                  </p>
                  {match.why.skills.length > 0 ? (
                    <p className="mt-3 text-[13px] leading-[1.6] text-foreground-secondary">
                      Asks for{" "}
                      {match.why.skills.map((skill) => skill.label).join(", ")}.
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
