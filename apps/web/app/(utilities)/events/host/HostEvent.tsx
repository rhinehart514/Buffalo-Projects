"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { z } from "zod";

import h from "./HostEvent.module.css";

import { FormPage } from "@/components/patterns/FormPage";
import { sheet as composer } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/toggle";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { getIdToken } from "@/lib/http/getIdToken";
import { cn } from "@/lib/utils";
import { watchSignedIn } from "@/presence/clientAuth";
import instrument from "@/profile/Instrument.module.css";
import { Line, PlaceField, WhenPicker } from "@/profile/OfferingComposer";
import { tidyLink } from "@/profile/offeringInput";

const requestsSchema = z.object({
  requests: z.array(
    z.object({
      eventId: z.string(),
      name: z.string(),
      when: z.string(),
      status: z.enum(["waiting", "live", "declined"]),
      note: z.string().nullable(),
    }),
  ),
});
type Requests = z.infer<typeof requestsSchema>["requests"];
const errorSchema = z.object({ error: z.string() });

const SPOT_MINUTES = [3, 5, 10] as const;
const PLACES = [
  "469 Franklin",
  "Seneca One",
  "Buffalo Niagara Medical Campus",
  "Central Library",
];

async function call(init?: RequestInit): Promise<Response> {
  const token = await getIdToken();
  const headers = new Headers({ "content-type": "application/json" });
  if (token) {
    headers.set("authorization", `Bearer ${token}`);
  }
  return fetch("/api/events/host", { cache: "no-store", ...init, headers });
}

function statusWord(status: Requests[number]["status"]): string {
  return status === "live"
    ? "Live"
    : status === "declined"
      ? "Not listed"
      : "Waiting for review today";
}

/**
 * Anyone signed in can ask to host an event. It is reviewed at the end of
 * the day and goes live only once approved (ADR 0008); until then nothing
 * about it is public, and this page is the only place it shows.
 */
export function HostEvent() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [requests, setRequests] = useState<Requests>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [hostName, setHostName] = useState("");
  const [starts, setStarts] = useState("");
  const [place, setPlace] = useState("");
  const [lineup, setLineup] = useState<number | null>(3);
  const [url, setUrl] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [working, setWorking] = useState<string | undefined>();
  const [sent, setSent] = useState(false);

  const load = useCallback(async () => {
    const response = await call().catch(() => null);
    const parsed = requestsSchema.safeParse(
      await response?.json().catch(() => null),
    );
    if (parsed.success) {
      setRequests(parsed.data.requests);
    }
  }, []);

  useEffect(
    () =>
      watchSignedIn((user) => {
        setSignedIn(Boolean(user));
        if (user) {
          setHostName((now) => now || user.displayName || "");
          void load();
        }
      }),
    [load],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const link = tidyLink(url);
    const missing = !title.trim()
      ? "Name the event."
      : !description.trim()
        ? "Say what happens, in a sentence or two."
        : !hostName.trim()
          ? "Say whose name hosts it."
          : !starts
            ? "Pick a day and a time."
            : !place.trim()
              ? "Say where it happens."
              : lineup === null && !link
                ? "Paste the page people sign up on."
                : null;
    if (missing) {
      setProblem(missing);
      return;
    }
    setWorking("Sending");
    setProblem(null);
    try {
      const response = await call({
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          hostName,
          startsAt: new Date(starts).toISOString(),
          endsAt: null,
          venue: place,
          lineup: lineup === null ? null : { slotMinutes: lineup },
          url: lineup === null ? link : null,
        }),
      });
      if (!response.ok) {
        const said = errorSchema.safeParse(
          await response.json().catch(() => null),
        );
        setProblem(
          said.success ? said.data.error : "That didn’t go through. Try again.",
        );
        return;
      }
      setSent(true);
      setTitle("");
      setDescription("");
      setStarts("");
      setPlace("");
      setUrl("");
      await load();
    } finally {
      setWorking(undefined);
    }
  }

  return (
    <FormPage variant="band" align="top" maxWidth={704}>
      <div data-instrument className={cn(instrument["screen"], h["page"])}>
        <div className={h["intro"]}>
          <p className={h["back"]}>
            <Link href="/events">Buffalo events</Link>
          </p>
          <h1 className={h["title"]}>Host an event</h1>
          <p className={h["lead"]}>
            Put your night on Buffalo’s calendar. People can take a spot on its
            page and show what they’re working on, and you run the lineup from
            there. We read every request at the end of the day; it goes live
            once it’s approved.
          </p>
          <p className={h["fine"]}>
            Hosting for an organization? Post it from that organization’s team,
            so it shows under the organization’s name.
          </p>
        </div>

        {signedIn === false ? (
          <EmailDoorField
            actionLabel="Sign in to host an event"
            returnTo="/events/host"
            sentNote="Open the link and you’ll land back here, ready to fill it in."
          />
        ) : null}

        {signedIn ? (
          <form
            className={composer["composer"]}
            noValidate
            aria-label="Host an event"
            onSubmit={(event) => void submit(event)}
          >
            <div className={composer["body"]}>
              <div className={composer["lead"]}>
                <Input
                  variant="surface"
                  className={composer["name"]}
                  aria-label="Event"
                  maxLength={160}
                  autoComplete="off"
                  placeholder="Name the event"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
                <Textarea
                  className={composer["about"]}
                  aria-label="What it is"
                  rows={2}
                  maxLength={2000}
                  placeholder="What happens, and who it’s for"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </div>
              <Line label="Hosted by">
                <Input
                  variant="surface"
                  className={composer["text"]}
                  aria-label="Hosted by"
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Your name"
                  value={hostName}
                  onChange={(event) => setHostName(event.target.value)}
                />
              </Line>
              <WhenPicker value={starts} onChange={setStarts} />
              <Line label="Where it happens">
                <PlaceField
                  label="Where it happens"
                  placeholder="The room or the building"
                  places={PLACES}
                  value={place}
                  onChange={setPlace}
                />
              </Line>
              <Line label="How people sign up">
                <div
                  className={cn(composer["times"], composer["signups"])}
                  role="group"
                  aria-label="How people sign up"
                >
                  {SPOT_MINUTES.map((minutes) => (
                    <Toggle
                      key={minutes}
                      className={composer["chip"]}
                      pressed={lineup === minutes}
                      onPressedChange={() => setLineup(minutes)}
                    >
                      {minutes}-min spots here
                    </Toggle>
                  ))}
                  <Toggle
                    className={composer["chip"]}
                    pressed={lineup === null}
                    onPressedChange={() => setLineup(null)}
                  >
                    On another site
                  </Toggle>
                </div>
              </Line>
              {lineup === null ? (
                <Line label="Where to sign up">
                  <Input
                    variant="surface"
                    className={composer["text"]}
                    aria-label="Where to sign up"
                    inputMode="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={2000}
                    placeholder="Paste a link"
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                  />
                </Line>
              ) : null}
              {problem ? (
                <p role="alert" className={composer["failed"]}>
                  {problem}
                </p>
              ) : null}
            </div>
            <div className={composer["foot"]}>
              <p className={composer["promise"]}>
                {sent
                  ? "Sent. It shows below until it’s reviewed today."
                  : "Nothing is public until it’s approved."}
              </p>
              <Button variant="move" type="submit" working={working}>
                Ask to host it
              </Button>
            </div>
          </form>
        ) : null}

        {requests.length > 0 ? (
          <section className={h["mine"]} aria-labelledby="mine-title">
            <h2 id="mine-title" className={h["mineTitle"]}>
              Your events
            </h2>
            <ul className={h["list"]}>
              {requests.map((request) => (
                <li key={request.eventId} className={h["row"]}>
                  <span className={h["name"]}>
                    {request.status === "live" ? (
                      <Link href={`/events/${request.eventId}`}>
                        {request.name}
                      </Link>
                    ) : (
                      request.name
                    )}
                  </span>
                  <span className={h["when"]}>{request.when}</span>
                  <span className={h["status"]} data-status={request.status}>
                    {statusWord(request.status)}
                    {request.note ? `: ${request.note}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </FormPage>
  );
}
