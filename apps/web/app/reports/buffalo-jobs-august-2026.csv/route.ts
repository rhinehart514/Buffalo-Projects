import { jobDeadline } from "@/jobs/facts";
import {
  applicationUrl,
  employerName,
  formatCompensation,
  locationName,
  PUBLIC_JOBS,
} from "@/jobs/publicIndex";

function cell(value: string | null | undefined): string {
  return `"${(value ?? "").replaceAll('"', '""')}"`;
}

export function GET() {
  const headings = [
    "title",
    "employer",
    "location",
    "sector",
    "work_mode",
    "employment_type",
    "compensation",
    "posted_at",
    "deadline",
    "checked_at",
    "source_organization",
    "source_url",
    "application_url",
  ];
  const rows = PUBLIC_JOBS.map((job) =>
    [
      job.title,
      employerName(job),
      locationName(job),
      job.sector,
      job.workMode,
      job.employmentType,
      formatCompensation(job),
      job.postedAt,
      jobDeadline(job),
      job.checkedAt,
      job.source.organization,
      job.source.sourceUrl,
      applicationUrl(job),
    ]
      .map(cell)
      .join(","),
  );
  return new Response([headings.map(cell).join(","), ...rows].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="buffalo-jobs-august-2026.csv"',
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
