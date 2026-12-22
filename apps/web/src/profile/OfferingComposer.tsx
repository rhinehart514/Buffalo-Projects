"use client";

import { useId, useMemo, useState, type ReactNode } from "react";

import styles from "./OfferingComposer.module.css";

import { sheet as c } from "@/components/patterns/Sheet";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Toggle } from "@/components/ui/toggle";
import {
  parseTime,
  payText,
  readPay,
  timeLabel,
  timeValue,
  upcomingDays,
  type PayUnit,
} from "@/organizations/offeringInput";

/**
 * The controls a role or an event is posted with. Each one is a line of the
 * thing being made, not a box on a form: a name is typed as the headline it
 * will be, a day is picked from the days ahead, a place from where Buffalo
 * already meets, pay as a figure and its unit.
 */

/** One section of the composer: its name above, its control under it. */
export function Line({
  label,
  aside,
  problem,
  children,
}: {
  label: string;
  /** A quiet control or note at the far end of the name's line. */
  aside?: ReactNode;
  /** What is missing or unreadable here, said under the control. */
  problem?: string | null | undefined;
  children: ReactNode;
}) {
  return (
    <div className={c["line"]} data-bad={problem ? "" : undefined}>
      <div className={c["lineHead"]}>
        <span className={c["label"]}>{label}</span>
        {aside}
      </div>
      {children}
      {problem ? (
        <p className={c["problem"]} role="alert">
          {problem}
        </p>
      ) : null}
    </div>
  );
}

const TIMES = ["9:00 am", "12:00 pm", "5:30 pm", "6:00 pm", "7:00 pm"];
const DAYS_AHEAD = 7;
const LONG_DAY = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});

/**
 * When an event starts: a day from the week ahead (or any later date), then
 * a time, pressed or typed the way it is said. It is two sections, Day and
 * Time. `value` is a
 * datetime-local string, empty until both are chosen.
 */
export function WhenPicker({
  value,
  onChange,
  problem,
}: {
  value: string;
  onChange: (next: string) => void;
  /** Said under the day until one is picked, then under the time. */
  problem?: string | null | undefined;
}) {
  const [day, setDay] = useState(value.slice(0, 10));
  const [time, setTime] = useState(value.slice(11, 16));
  const [typed, setTyped] = useState("");
  const days = useMemo(() => upcomingDays(new Date(), DAYS_AHEAD), []);
  const later = Boolean(day) && !days.some((choice) => choice.value === day);
  const otherId = useId();

  function choose(nextDay: string, nextTime: string) {
    setDay(nextDay);
    setTime(nextTime);
    onChange(nextDay && nextTime ? `${nextDay}T${nextTime}` : "");
  }

  const said = typed ? parseTime(typed) : null;
  return (
    <>
      <Line
        label="Day"
        problem={problem && !day ? problem : null}
        aside={
          <label
            className={c["otherDay"]}
            htmlFor={otherId}
            data-on={later ? "" : undefined}
          >
            {later
              ? LONG_DAY.format(new Date(`${day}T12:00:00`))
              : "A later date"}
            <Input
              variant="surface"
              id={otherId}
              type="date"
              min={days[0]?.value}
              value={later ? day : ""}
              onChange={(event) => choose(event.target.value, time)}
            />
          </label>
        }
      >
        <div className={c["days"]} role="group" aria-label="Day">
          {days.map((choice) => (
            <button
              key={choice.value}
              type="button"
              className={c["day"]}
              aria-pressed={choice.value === day}
              aria-label={LONG_DAY.format(new Date(`${choice.value}T12:00:00`))}
              onClick={() => choose(choice.value, time)}
            >
              <span className={c["dayWord"]}>{choice.weekday}</span>
              <b>{choice.day}</b>
            </button>
          ))}
        </div>
      </Line>
      <Line
        label="Time"
        problem={problem && day ? problem : null}
        aside={
          typed && said ? (
            <span className={c["readBack"]}>{timeLabel(said)}</span>
          ) : null
        }
      >
        <div className={c["times"]} role="group" aria-label="Time">
          {TIMES.map((label) => {
            const at = parseTime(label);
            const stored = at ? timeValue(at) : "";
            return (
              <button
                key={label}
                type="button"
                className={c["chip"]}
                aria-pressed={stored === time && !typed}
                onClick={() => {
                  setTyped("");
                  choose(day, stored);
                }}
              >
                {label}
              </button>
            );
          })}
          <Input
            variant="surface"
            className={c["timeField"]}
            aria-label="Another time"
            placeholder="Other"
            autoComplete="off"
            value={typed}
            data-read={said ? "" : undefined}
            onChange={(event) => {
              const text = event.target.value;
              setTyped(text);
              const read = parseTime(text);
              if (read) {
                choose(day, timeValue(read));
              } else if (!text) {
                choose(day, "");
              }
            }}
          />
        </div>
      </Line>
    </>
  );
}

/**
 * Where it is: typed, or pressed from the places Buffalo's roles and events
 * already name. A suggestion fills the field; it never replaces typing.
 */
export function PlaceField({
  value,
  onChange,
  places,
  placeholder,
  label,
}: {
  value: string;
  onChange: (next: string) => void;
  places: readonly string[];
  placeholder: string;
  label: string;
}) {
  const typed = value.trim().toLowerCase();
  const offered = places
    .filter(
      (place) =>
        place.toLowerCase() !== typed &&
        (!typed || place.toLowerCase().includes(typed)),
    )
    .slice(0, 4);
  return (
    <div className={c["place"]}>
      <Input
        variant="surface"
        className={c["text"]}
        aria-label={label}
        maxLength={160}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {offered.length > 0 ? (
        <div
          className={c["offers"]}
          role="group"
          aria-label="Places in Buffalo"
        >
          {offered.map((place) => (
            <button
              key={place}
              type="button"
              className={c["chip"]}
              onClick={() => onChange(place)}
            >
              {place}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const PAY_UNITS: readonly { value: PayUnit; label: string }[] = [
  { value: "hour", label: "an hour" },
  { value: "year", label: "a year" },
];

/**
 * Pay exactly as the Organization states it: a figure or a range, by the
 * hour or the year, shown back as the posting will read. Wording this can't
 * hold (a stipend, "plus tips") is typed whole instead.
 */
export function PayField({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string | null) => void;
}) {
  const read = readPay(value);
  const [own, setOwn] = useState(Boolean(value) && !read);
  const [low, setLow] = useState(read?.low ?? "");
  const [high, setHigh] = useState(read?.high ?? "");
  const [unit, setUnit] = useState<PayUnit>(read?.unit ?? "hour");

  function figures(next: { low: string; high: string; unit: PayUnit }) {
    setLow(next.low);
    setHigh(next.high);
    setUnit(next.unit);
    onChange(payText(next));
  }

  if (own) {
    return (
      <div className={c["pay"]}>
        <Input
          variant="surface"
          className={c["text"]}
          aria-label="Pay, in your words"
          maxLength={120}
          autoComplete="off"
          placeholder="$500 stipend, paid at the end"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className={c["textMove"]}
          onClick={() => {
            setOwn(false);
            figures({ low: "", high: "", unit });
          }}
        >
          Use figures
        </button>
      </div>
    );
  }
  const said = payText({ low, high, unit });
  return (
    <div className={c["pay"]}>
      <span className={c["money"]}>
        <span aria-hidden>$</span>
        <Input
          variant="surface"
          aria-label="Pay from"
          inputMode="decimal"
          autoComplete="off"
          placeholder="19"
          value={low}
          onChange={(event) => figures({ low: event.target.value, high, unit })}
        />
      </span>
      <span className={c["to"]} aria-hidden>
        to
      </span>
      <span className={c["money"]}>
        <span aria-hidden>$</span>
        <Input
          variant="surface"
          aria-label="Pay up to, if it is a range"
          inputMode="decimal"
          autoComplete="off"
          placeholder="or up to"
          value={high}
          onChange={(event) => figures({ low, high: event.target.value, unit })}
        />
      </span>
      <SegmentedControl
        label="Paid by"
        className={styles["unit"] ?? ""}
        options={PAY_UNITS}
        value={unit}
        onValueChange={(next) => figures({ low, high, unit: next })}
      />
      {said ? (
        <span className={c["readBack"]}>Reads “{said}”</span>
      ) : (
        <button
          type="button"
          className={c["textMove"]}
          onClick={() => {
            setOwn(true);
            onChange("");
          }}
        >
          Write it your way
        </button>
      )}
    </div>
  );
}

/** The one reason a job may state no pay: New York's rule starts at four people. */
export function FewPeople({
  pressed,
  onChange,
}: {
  pressed: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className={c["offers"]}>
      <Toggle
        className={c["chip"]}
        pressed={pressed}
        onPressedChange={onChange}
      >
        No pay to state: fewer than four of us work here
      </Toggle>
    </div>
  );
}
