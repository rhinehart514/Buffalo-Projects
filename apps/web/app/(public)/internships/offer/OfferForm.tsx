"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { z } from "zod";

import {
  PAY_LABELS,
  SEASON_LABELS,
  WORK_MODE_LABELS,
  YEAR_LABELS,
} from "../labels";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { SCHOOL_YEARS, type SchoolYear } from "@/jobs/schoolYears";

interface OfferDraft {
  company: string;
  companySite: string;
  contactName: string;
  contactEmail: string;
  title: string;
  area: string;
  years: SchoolYear[];
  season: string;
  startYear: string;
  pay: string;
  payDetail: string;
  workMode: string;
  location: string;
  summary: string;
  postingUrl: string;
  applyBy: string;
  consent: boolean;
  website: string;
}

const START_YEARS = ["2026", "2027", "2028"];

const ErrorSchema = z.object({
  error: z.string().optional(),
  fields: z.array(z.string()).optional(),
});

function Labeled({
  label,
  hint,
  invalid,
  children,
}: {
  label: string;
  hint?: string;
  invalid?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-2 text-[14px]">
      <span className="font-medium">
        {label}
        {invalid ? <span className="ml-2 text-[13px]">Check this</span> : null}
      </span>
      {children}
      {hint ? (
        <span className="text-[13px] text-foreground-secondary">{hint}</span>
      ) : null}
    </label>
  );
}

export function OfferForm({
  areas,
}: {
  areas: ReadonlyArray<{ slug: string; label: string }>;
}) {
  const [draft, setDraft] = useState<OfferDraft>({
    company: "",
    companySite: "",
    contactName: "",
    contactEmail: "",
    title: "",
    area: areas[0]?.slug ?? "",
    years: ["junior", "senior"],
    season: "summer",
    startYear: "2027",
    pay: "paid",
    payDetail: "",
    workMode: "onsite",
    location: "Buffalo, NY",
    summary: "",
    postingUrl: "",
    applyBy: "",
    consent: false,
    website: "",
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState<string[]>([]);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("area");
    if (requested && areas.some((area) => area.slug === requested)) {
      setDraft((current) => ({ ...current, area: requested }));
    }
  }, [areas]);

  function set<K extends keyof OfferDraft>(key: K, value: OfferDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function toggleYear(year: SchoolYear) {
    setDraft((current) => ({
      ...current,
      years: current.years.includes(year)
        ? current.years.filter((value) => value !== year)
        : [...current.years, year],
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setInvalid([]);
    try {
      const response = await fetch("/api/internships/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          startYear: Number(draft.startYear),
          payDetail: draft.payDetail || undefined,
          postingUrl: draft.postingUrl || null,
          applyBy: draft.applyBy || null,
        }),
      });
      if (response.ok) {
        setSent(true);
        return;
      }
      const body = ErrorSchema.safeParse(await response.json());
      setError(
        body.success && body.data.error
          ? body.data.error
          : "Your offer could not be sent. Try again.",
      );
      setInvalid(body.success ? (body.data.fields ?? []) : []);
    } catch {
      setError(
        "Your offer could not be sent. Your details are still here; try again.",
      );
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <section role="status" className="grid gap-4">
        <h2 className="text-[24px] font-semibold">Thanks, it&apos;s in.</h2>
        <p className="text-[15px] leading-[1.65] text-foreground-secondary">
          A person will check {draft.title} at {draft.company} and add it to the
          right student section. We may email {draft.contactEmail} if something
          needs confirming. Nothing is public until then.
        </p>
        <div>
          <ButtonLink href="/internships">See the internships page</ButtonLink>
        </div>
      </section>
    );
  }

  const bad = (key: string) => invalid.includes(key);

  return (
    <form onSubmit={(event) => void submit(event)} className="grid gap-6">
      <h2 className="text-[20px] font-semibold">The company</h2>
      <Labeled label="Company name" invalid={bad("company")}>
        <Input
          required
          minLength={2}
          maxLength={120}
          autoComplete="organization"
          value={draft.company}
          onChange={(event) => set("company", event.target.value)}
        />
      </Labeled>
      <Labeled
        label="Company website"
        hint="Starts with https://"
        invalid={bad("companySite")}
      >
        <Input
          required
          type="url"
          maxLength={300}
          placeholder="https://example.com"
          value={draft.companySite}
          onChange={(event) => set("companySite", event.target.value)}
        />
      </Labeled>

      <h2 className="mt-4 text-[20px] font-semibold">The internship</h2>
      <Labeled label="Role title" invalid={bad("title")}>
        <Input
          required
          minLength={3}
          maxLength={140}
          placeholder="Software engineering intern"
          value={draft.title}
          onChange={(event) => set("title", event.target.value)}
        />
      </Labeled>
      <Labeled label="Section students will find it in" invalid={bad("area")}>
        <NativeSelect
          value={draft.area}
          onChange={(event) => set("area", event.target.value)}
        >
          {areas.map((area) => (
            <option key={area.slug} value={area.slug}>
              {area.label}
            </option>
          ))}
        </NativeSelect>
      </Labeled>
      <fieldset>
        <legend className="text-[14px] font-medium">
          Who it&apos;s for
          {bad("years") ? (
            <span className="ml-2 text-[13px]">Pick at least one</span>
          ) : null}
        </legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {SCHOOL_YEARS.map((year) => {
            const on = draft.years.includes(year);
            return (
              <button
                key={year}
                type="button"
                aria-pressed={on}
                onClick={() => toggleYear(year)}
                className={`rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
                  on
                    ? "border-foreground bg-foreground text-background"
                    : "border-border hover:border-foreground"
                }`}
              >
                {YEAR_LABELS[year]}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labeled label="When" invalid={bad("season")}>
          <NativeSelect
            value={draft.season}
            onChange={(event) => set("season", event.target.value)}
          >
            {Object.entries(SEASON_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Labeled>
        <Labeled label="Year" invalid={bad("startYear")}>
          <NativeSelect
            value={draft.startYear}
            onChange={(event) => set("startYear", event.target.value)}
          >
            {START_YEARS.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </NativeSelect>
        </Labeled>
        <Labeled label="Pay" invalid={bad("pay")}>
          <NativeSelect
            value={draft.pay}
            onChange={(event) => set("pay", event.target.value)}
          >
            {Object.entries(PAY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Labeled>
        <Labeled
          label="Pay details (optional)"
          hint="For example, $22 an hour"
          invalid={bad("payDetail")}
        >
          <Input
            maxLength={80}
            value={draft.payDetail}
            onChange={(event) => set("payDetail", event.target.value)}
          />
        </Labeled>
        <Labeled label="Where they'll work" invalid={bad("workMode")}>
          <NativeSelect
            value={draft.workMode}
            onChange={(event) => set("workMode", event.target.value)}
          >
            {Object.entries(WORK_MODE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Labeled>
        <Labeled label="Location" invalid={bad("location")}>
          <Input
            required
            minLength={2}
            maxLength={120}
            value={draft.location}
            onChange={(event) => set("location", event.target.value)}
          />
        </Labeled>
      </div>
      <Labeled
        label="What the intern will do"
        hint="Two or three sentences. Students read this first."
        invalid={bad("summary")}
      >
        <Textarea
          required
          minLength={20}
          maxLength={800}
          rows={5}
          value={draft.summary}
          onChange={(event) => set("summary", event.target.value)}
        />
      </Labeled>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labeled
          label="Link to apply (optional)"
          hint="Your posting or careers page"
          invalid={bad("postingUrl")}
        >
          <Input
            type="url"
            maxLength={500}
            placeholder="https://"
            value={draft.postingUrl}
            onChange={(event) => set("postingUrl", event.target.value)}
          />
        </Labeled>
        <Labeled label="Apply by (optional)" invalid={bad("applyBy")}>
          <Input
            type="date"
            value={draft.applyBy}
            onChange={(event) => set("applyBy", event.target.value)}
          />
        </Labeled>
      </div>

      <h2 className="mt-4 text-[20px] font-semibold">You</h2>
      <p className="-mt-3 text-[14px] text-foreground-secondary">
        Only for checking the offer. Never shown to students or in the API.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labeled label="Your name" invalid={bad("contactName")}>
          <Input
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            value={draft.contactName}
            onChange={(event) => set("contactName", event.target.value)}
          />
        </Labeled>
        <Labeled label="Work email" invalid={bad("contactEmail")}>
          <Input
            required
            type="email"
            maxLength={200}
            autoComplete="email"
            value={draft.contactEmail}
            onChange={(event) => set("contactEmail", event.target.value)}
          />
        </Labeled>
      </div>
      <div aria-hidden="true" className="hidden">
        <label>
          Leave this empty
          <input
            tabIndex={-1}
            autoComplete="off"
            value={draft.website}
            onChange={(event) => set("website", event.target.value)}
          />
        </label>
      </div>
      <label className="flex items-start gap-3 text-[14px] leading-[1.6]">
        <input
          type="checkbox"
          required
          className="mt-1"
          checked={draft.consent}
          onChange={(event) => set("consent", event.target.checked)}
        />
        <span>
          I can offer this internship for my company, and Buffalo Projects may
          publish these details (not my name or email) once it&apos;s checked.
        </span>
      </label>
      {error ? <p role="alert">{error}</p> : null}
      <div>
        <Button
          type="submit"
          status={pending ? "pending" : "idle"}
          disabled={pending}
        >
          Send the offer
        </Button>
      </div>
    </form>
  );
}
