// The nights a builder chose to show on their page: where they're going next,
// what they're bringing, and where they've been. Same compact dark rows as the
// projects grid above it.

import { nightLabel, type PresenceMark, past, upcoming } from "./model";

import { Calendar } from "@/icons";
import { todayIso } from "@/time/buffaloDate";

function shortDate(date: string): string {
  return nightLabel(date, false);
}

function Rows({ marks }: { marks: PresenceMark[] }) {
  return (
    <ul className="rounded-[8px] bg-[#191D1C]">
      {marks.map((mark) => (
        <li
          key={`${mark.eventId}-${mark.date}`}
          className="grid min-h-9 grid-cols-[56px_minmax(0,1fr)] items-center gap-3 border-b border-[#2B312F] px-3 py-1.5 text-xs last:border-b-0 md:grid-cols-[72px_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"
        >
          <span className="tabular-nums text-[#A2AAA6]">
            {shortDate(mark.date)}
          </span>
          <a
            href={mark.eventPath}
            className="truncate font-medium text-[#ECEDE9] hover:text-[#5AB0F7]"
          >
            {mark.eventName}
          </a>
          <span className="hidden truncate text-[#A2AAA6] md:block">
            {mark.host}
          </span>
          <span className="col-start-2 truncate text-[#ECEDE9] md:col-start-auto">
            {mark.projectTitle ? (
              mark.projectUrl ? (
                <a
                  href={mark.projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#ECEDE9] hover:text-[#5AB0F7]"
                >
                  {mark.projectTitle}
                </a>
              ) : (
                mark.projectTitle
              )
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ProfileNights({ marks }: { marks: PresenceMark[] }) {
  if (marks.length === 0) {
    return null;
  }
  const today = todayIso();
  const next = upcoming(marks, today);
  const earlier = past(marks, today).slice(0, 8);
  return (
    <section
      aria-labelledby="profile-nights-heading"
      className="mt-3 space-y-3 rounded-[12px] bg-[#121514] p-3 sm:p-4"
    >
      <h2
        id="profile-nights-heading"
        className="flex items-center gap-2 text-xs"
      >
        <Calendar size={14} aria-hidden="true" className="text-[#A2AAA6]" />
        <span className="font-semibold text-[#ECEDE9]">Nights</span>
        <span className="tabular-nums text-[#A2AAA6]">
          {next.length} coming up
        </span>
      </h2>
      {next.length > 0 ? <Rows marks={next} /> : null}
      {earlier.length > 0 ? (
        <>
          <p className="pt-1 text-[11px] text-[#A2AAA6]">Earlier</p>
          <Rows marks={earlier} />
        </>
      ) : null}
    </section>
  );
}
