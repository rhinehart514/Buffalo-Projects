import { nightLabel, type PresenceMark, past, upcoming } from "./model";

import { Calendar } from "@/icons";
import { todayIso } from "@/time/buffaloDate";

function shortDate(date: string): string {
  return nightLabel(date, false);
}

function Rows({ marks }: { marks: PresenceMark[] }) {
  return (
    <ul className="rounded-control border border-line bg-card">
      {marks.map((mark) => (
        <li
          key={`${mark.eventId}-${mark.date}`}
          className="grid min-h-9 grid-cols-[56px_minmax(0,1fr)] items-center gap-3 border-b border-line px-3 py-1.5 text-meta last:border-b-0 md:grid-cols-[72px_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"
        >
          <span className="tabular-nums text-ink-3">
            {shortDate(mark.date)}
          </span>
          <a
            href={mark.eventPath}
            className="truncate font-medium text-ink hover:text-link"
          >
            {mark.eventName}
          </a>
          <span className="hidden truncate text-ink-3 md:block">
            {mark.host}
          </span>
          <span className="col-start-2 truncate text-ink md:col-start-auto">
            {mark.projectTitle ? (
              mark.projectUrl ? (
                <a
                  href={mark.projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-ink hover:text-link"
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
      className="mt-3 space-y-3 rounded-menu bg-well p-3 sm:p-4"
    >
      <h2
        id="profile-nights-heading"
        className="flex items-center gap-2 text-meta"
      >
        <Calendar size={14} aria-hidden="true" className="text-ink-2" />
        <span className="font-medium text-ink">Nights</span>
        <span className="tabular-nums text-ink-2">{next.length} coming up</span>
      </h2>
      {next.length > 0 ? <Rows marks={next} /> : null}
      {earlier.length > 0 ? (
        <>
          <p className="pt-1 text-micro text-ink-2">Earlier</p>
          <Rows marks={earlier} />
        </>
      ) : null}
    </section>
  );
}
