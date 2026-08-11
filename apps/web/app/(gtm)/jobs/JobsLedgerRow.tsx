import Image from "next/image";

import type { JobsLedgerItem } from "./types";

export function titleCase(value: string): string {
  return value
    .replaceAll("_", " ")
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatDate(value: string | null): string {
  if (!value) {
    return "No closing date stated";
  }
  const date = new Date(`${value.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatCheckedDate(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatChecked(value: string, asOf: string): string {
  const formatted = formatCheckedDate(value);
  return value.slice(0, 10) === asOf.slice(0, 10)
    ? `Checked today · ${formatted}`
    : `Checked ${formatted}`;
}

function deadlineText(value: string | null): string {
  return value ? `Deadline ${formatDate(value)}` : "No closing date stated";
}

function sourceDomain(value: string | null): string {
  if (!value) {
    return "Source unavailable";
  }
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

function OpeningLink({ job }: { job: JobsLedgerItem }) {
  return job.applicationUrl ? (
    <a
      href={job.applicationUrl}
      target="_blank"
      rel="noreferrer"
      className="focus-blue group block min-w-0 text-left"
      aria-label={`Apply for ${job.title} at ${job.sourceName}. Opens in a new tab.`}
    >
      <span className="block truncate text-[13px] font-medium leading-5 text-foreground transition-colors group-hover:text-blue-300 sm:text-[14px]">
        {job.title}
      </span>
      <span className="mt-1 block truncate text-[11px] leading-4 text-foreground-secondary">
        {job.employer}
        {job.location ? ` · ${job.location}` : " · Location not stated"}
      </span>
    </a>
  ) : (
    <div className="min-w-0">
      <span className="block truncate text-[13px] font-medium leading-5 text-foreground sm:text-[14px]">
        {job.title}
      </span>
      <span className="mt-1 block truncate text-[11px] leading-4 text-foreground-secondary">
        {job.employer}
      </span>
    </div>
  );
}

function SourceImage({
  image,
  sourceName,
}: {
  image: JobsLedgerItem["image"];
  sourceName: string;
}) {
  if (!image) {
    return null;
  }
  return (
    <a
      href={image.sourceUrl}
      target="_blank"
      rel="noreferrer"
      className="focus-blue block size-10 shrink-0 overflow-hidden border border-border bg-black sm:size-11"
      aria-label={`${sourceName} source image. ${image.provenance}. Opens in a new tab.`}
      title={`${image.provenance} · ${image.uncertainty}`}
    >
      <Image
        src={image.localPath}
        alt={image.alt}
        width={44}
        height={44}
        sizes="44px"
        className="size-full object-contain p-1"
      />
    </a>
  );
}

export function JobsLedgerRow({
  job,
  asOf,
}: {
  job: JobsLedgerItem;
  asOf: string;
}) {
  return (
    <li className="grid gap-4 border-b border-border py-4 md:grid-cols-[minmax(0,2.15fr)_minmax(150px,0.9fr)_minmax(148px,0.82fr)_minmax(170px,0.92fr)_auto] md:items-start md:gap-5">
      <div className="flex min-w-0 gap-3">
        <SourceImage image={job.image} sourceName={job.employer} />
        <div className="min-w-0">
          <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
            {titleCase(job.opportunityKind)} · {titleCase(job.sector)}
          </span>
          <OpeningLink job={job} />
        </div>
      </div>

      <div className="grid grid-cols-[5.2rem_minmax(0,1fr)] gap-x-3 gap-y-1 md:block">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary md:hidden">
          Pay
        </span>
        <span className="break-words font-mono text-[12px] leading-5 text-foreground-secondary">
          {job.pay ?? "Not published"}
        </span>
      </div>

      <div className="grid grid-cols-[5.2rem_minmax(0,1fr)] gap-x-3 gap-y-1 md:block">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary md:hidden">
          Deadline
        </span>
        <span
          className={`text-[12px] leading-5 ${job.deadline ? "text-foreground-secondary" : "text-foreground-tertiary"}`}
        >
          {deadlineText(job.deadline)}
        </span>
      </div>

      <div className="grid grid-cols-[5.2rem_minmax(0,1fr)] gap-x-3 gap-y-1 md:block">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary md:hidden">
          Source
        </span>
        <span className="min-w-0">
          {job.sourceUrl ? (
            <a
              href={job.sourceUrl}
              target="_blank"
              rel="noreferrer"
              title={sourceDomain(job.sourceUrl)}
              className="focus-blue block truncate text-[12px] text-foreground-secondary underline decoration-border underline-offset-4 transition-colors hover:text-blue-300 hover:decoration-blue-300"
            >
              {job.sourceName}
            </a>
          ) : (
            <span className="text-[12px] text-foreground-tertiary">
              Source unavailable
            </span>
          )}
          <span className="mt-1 block text-[10px] leading-4 text-foreground-tertiary">
            {formatChecked(job.checkedAt, asOf)}
          </span>
        </span>
      </div>

      {job.applicationUrl ? (
        <a
          href={job.applicationUrl}
          target="_blank"
          rel="noreferrer"
          className="focus-blue inline-flex min-h-11 items-center justify-start text-[12px] font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-blue-300 hover:decoration-blue-300 md:min-h-0 md:justify-end"
          aria-label={`Apply at source for ${job.title}`}
        >
          Apply at source{" "}
          <span aria-hidden className="ml-1 text-[14px]">
            ↗
          </span>
        </a>
      ) : (
        <span className="text-[11px] text-foreground-tertiary">
          Application link unavailable
        </span>
      )}
    </li>
  );
}
