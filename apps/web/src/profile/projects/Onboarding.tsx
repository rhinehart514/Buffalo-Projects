"use client";

import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { z } from "zod";

import { addPath } from "./addedClient";
import { AGENT_LINE, agentLine } from "./agentLine";
import { markKeepHandoff, takeKeepHandoff } from "./keepHandoff";
import { CrosshairProvider, measureViews } from "./measures/charts";
import { dateWord, dayWord, FORMULAS, hourWord, times } from "./measures/words";
import styles from "./Onboarding.module.css";
import { RouteView } from "./Route";
import {
  type RouteFrom,
  RouteRows,
  routeLine,
  stashWants,
  useFundingRoute,
  WantsChoice,
} from "./Wants";

import { CopyButton } from "@/components/common/CopyButton";
import { HeatGrid } from "@/components/patterns/Chart";
import { BrandMark, StageGlyph } from "@/components/patterns/Instrument";
import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import type { FundingAnswers } from "@/funding/fit";
import {
  type Heading,
  type MoneyKind,
  moneyKind,
  type RouteStop,
} from "@/funding/route";
import { bringHref, companyLinesOf, ideaHref } from "@/funding/routeLink";
import { Github } from "@/icons";
import { cn } from "@/lib/utils";
import type { AroundItem } from "@/listings/item";
import { fetchYourProjects } from "@/profile/ownerData";
import type { Around } from "@/profile/projects/around";
import {
  addRepository,
  changeCompanyFact,
  keepYourProject,
  setProjectHeading,
} from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import { weekApi } from "@/profile/week/weekApi";
import { withPicks } from "@/projectRecord/added";
import type { RepoPreview } from "@/projectRecord/read/preview";
import type { ProjectReadings } from "@/projectRecord/readings";
import { bringList, repoFullName } from "@/projectRecord/repoName";
import { useAuthStore } from "@/stores/authStore";
import type { Want } from "@/week/wants";

/*
 * Starting a project, in one modal (Jacob, 12/14: one flow), each step built
 * to DESIGN.md "Sheets and steps": one line, one sentence, one object, and its
 * moves in the foot. Repositories: your agent's line, then their last twelve
 * weeks checked on GitHub now, measured exactly as a kept project is. A
 * sentence skips the twelve weeks and stays an Idea, and goes straight to
 * keep: the door already asked what they want from Buffalo, so the sheet
 * never asks again, and keep says their sentence back. Repositories ask what
 * they want only when nothing was picked yet. Keep shows what's open for
 * what they picked, with one button. The agent's link (/projects?bring=…) opens at
 * the twelve weeks, a sentence (/projects?idea=…) after them. Nothing is
 * stored until the person keeps: signed in, now; with GitHub, the one-time
 * handoff marker keeps it on the way back; with email, opening the link does.
 */

export type OnboardingStep = "agent" | "reading" | "wants" | "keep";

export { AGENT_LINE, agentLine };

/** What an older link's heading says they want, for links made before wants. */
function wantsOfHeading(heading: Heading | null): Want[] {
  return heading === "money" || heading === "programs"
    ? ["funding"]
    : heading === "hired"
      ? ["jobs"]
      : [];
}

/** A reading anyone can open: this project's own public repository. */
const EXAMPLE = ["rhinehart514/Buffalo-Projects"];

const ROW_CHART = 28;

type Row =
  | { readonly status: "reading" }
  | { readonly status: "read"; readonly preview: RepoPreview }
  | { readonly status: "failed"; readonly error: string };

/** What a reading must carry to be drawn; the server built the rest. */
const drawable = z.looseObject({
  fullName: z.string(),
  name: z.string(),
  url: z.string(),
  stage: z.string(),
  readings: z.looseObject({ measures: z.looseObject({}) }),
});
/** The endpoint's answer: a reading, or its refusal in its own words. */
const readAnswer = z.object({
  status: z.literal("read"),
  preview: z.custom<RepoPreview>((value) => drawable.safeParse(value).success),
});
const refusal = z.object({ error: z.string() });

async function readOne(repo: string): Promise<Row> {
  try {
    const response = await fetch(
      `/api/projects/preview?repo=${encodeURIComponent(repo)}`,
    );
    const body: unknown = await response.json().catch(() => null);
    const read = readAnswer.safeParse(body);
    if (response.ok && read.success) {
      return { status: "read", preview: read.data.preview };
    }
    return {
      status: "failed",
      error:
        refusal.safeParse(body).data?.error ??
        "GitHub didn’t answer. Try again in a minute.",
    };
  } catch {
    return { status: "failed", error: "GitHub didn’t answer." };
  }
}

/**
 * The repositories in what was pasted: the agent's whole link, or names and
 * GitHub addresses. Words that aren't repositories name none.
 */
export function pastedRepos(value: string): string[] {
  const text = value.trim();
  const bring = /[?&]bring=([^&#\s]+)/u.exec(text)?.[1];
  if (bring) {
    return bringList(decodeURIComponent(bring));
  }
  const words = text.split(/[\s,]+/u).filter(Boolean);
  return words.length && words.every((word) => repoFullName(word))
    ? bringList(text)
    : [];
}

/**
 * Where this start lives as a link: the repositories or the sentence, with
 * what they want, what they answered and what they picked. Also the handoff marker's words, so
 * a GitHub sign-in keeps it on the way back only if they match.
 */
function startHref(
  said: string,
  repos: readonly string[],
  heading: Heading | null,
  answers: FundingAnswers,
  wants: readonly Want[],
  picks: readonly AroundItem[],
): string {
  return withPicks(
    said
      ? ideaHref(said, heading, answers, wants)
      : bringHref(repos, heading, answers, wants),
    picks.map((item) => item.path),
  );
}

export function Onboarding({
  start,
  repos: given,
  said = "",
  heading: givenHeading = null,
  facts = {},
  wants: givenWants = [],
  picks = NO_PICKS,
  around,
  today,
  onClose,
}: {
  start: OnboardingStep;
  repos: readonly string[];
  /** A project started from a sentence: nothing to check, it stays an Idea. */
  said?: string;
  /** Where the link said the projects are going, and the answers it carried. */
  heading?: Heading | null;
  facts?: FundingAnswers;
  /** What they said they want from Buffalo, on the door or in the link. */
  wants?: readonly Want[];
  /** Jobs, events and funding picked on the way in, added once it is kept. */
  picks?: readonly AroundItem[];
  around: Around;
  /** Buffalo's day, from the server, so the route counts days as the catalog does. */
  today: string;
  /** Closed; `kept` when projects were kept and Projects should read again, at the one project when it was one. */
  onClose: (kept: boolean, path?: string) => void;
}) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const signedIn = initialized && uid !== null;
  // A sentence comes from the door, which already asked what they want:
  // straight to keep, picked or not, so every screen takes the same steps.
  const [step, setStep] = useState<OnboardingStep>(() =>
    said ? "keep" : given.length ? start : "agent",
  );
  const [repos, setRepos] = useState<readonly string[]>(given);
  const [rows, setRows] = useState<Readonly<Record<string, Row>>>({});
  const [pasted, setPasted] = useState("");
  const [email, setEmail] = useState(false);
  const heading = givenHeading;
  const [wants, setWants] = useState<readonly Want[]>(
    givenWants.length ? givenWants : wantsOfHeading(givenHeading),
  );
  // Said already (the door, the link): the reading goes straight to the route.
  // A sentence never asks: the door it came from asked already.
  const [askWants] = useState(() => !said && wants.length === 0);
  const [answers, setAnswers] = useState<FundingAnswers>(facts);
  const [keeping, setKeeping] = useState(false);
  const kept = useRef(false);
  const autoKeep = useRef<boolean | null>(null);
  const emailRef = useRef<HTMLDivElement>(null);

  // Keep with email opens under what's open: bring it into view, ready to type.
  useEffect(() => {
    if (email) {
      emailRef.current?.scrollIntoView({ block: "nearest" });
      emailRef.current?.querySelector("input")?.focus();
    }
  }, [email]);

  useEffect(() => {
    let live = true;
    setRows(Object.fromEntries(repos.map((r) => [r, { status: "reading" }])));
    for (const repo of repos) {
      void readOne(repo).then((row) => {
        if (live) {
          setRows((current) => ({ ...current, [repo]: row }));
        }
      });
    }
    return () => {
      live = false;
    };
  }, [repos]);

  const read = useMemo(
    () =>
      repos.flatMap((repo) => {
        const row = rows[repo];
        return row?.status === "read" ? [row.preview] : [];
      }),
    [repos, rows],
  );
  const settled =
    Boolean(said) ||
    (repos.length > 0 &&
      repos.every((repo) => rows[repo] && rows[repo]?.status !== "reading"));
  // Their own note: where they said it's going, or Money when they want funding.
  const note =
    heading ?? (wants.includes("funding") ? ("money" as const) : null);

  const keep = useCallback(async () => {
    if (!said && !read.length) {
      return;
    }
    setKeeping(true);
    let count = 0;
    let first: string | null = null;
    const missed: string[] = [];
    const lines = companyLinesOf(answers);
    const starts = said
      ? [{ name: said, text: said }]
      : read.map((preview) => ({ name: preview.fullName, text: preview.url }));
    for (const one of starts) {
      const token = await ownerToken();
      const added = await (
        said ? keepYourProject(token, one.text) : addRepository(token, one.text)
      ).catch(() => ({
        ok: false as const,
        error: "Couldn’t keep it.",
      }));
      if (added.ok) {
        count += 1;
        // Their own note and their own answers, kept with each project.
        const { projectId } = added.value;
        if (first === null) {
          first = projectId;
          for (const item of picks) {
            await addPath(projectId, item.path).catch(() =>
              missed.push(item.title),
            );
          }
        }
        if (note) {
          await setProjectHeading(token, projectId, note).catch(() => null);
        }
        for (const line of lines) {
          await changeCompanyFact(token, projectId, line).catch(() => null);
        }
      } else {
        missed.push(`${one.name}: ${added.error}`);
      }
    }
    if (count && wants.length) {
      await weekApi
        .change({ action: "wants", wants: [...wants] })
        .catch(() => null);
    }
    setKeeping(false);
    if (!count) {
      say({
        look: "toast",
        tone: "failed",
        text: "Nothing was kept.",
        detail: missed.join("; "),
        keep: true,
        irreversible: true,
      });
      return;
    }
    say({
      look: "toast",
      text: `Kept ${times(count, "project")}. Only you see ${count === 1 ? "it" : "them"}.`,
      detail: missed.length ? `Not kept: ${missed.join("; ")}` : undefined,
      irreversible: true,
    });
    kept.current = true;
    // One project with something in it opens there; the rest is the list.
    const one =
      count === 1 && picks.length
        ? await fetchYourProjects().catch(() => null)
        : null;
    onClose(
      true,
      one?.projects.find((each) => each.project.id === first)?.project.path,
    );
  }, [said, read, onClose, note, answers, wants, picks]);

  // Back from signing in with "Keep with GitHub": keep once every read lands.
  useEffect(() => {
    if (!signedIn || (!said && !repos.length)) {
      return;
    }
    autoKeep.current ??= takeKeepHandoff(
      startHref(said, repos, heading, answers, wants, picks),
    );
    if (autoKeep.current) {
      setStep("keep");
      if (settled) {
        autoKeep.current = false;
        void keep();
      }
    }
  }, [said, signedIn, repos, settled, keep, heading, answers, wants, picks]);

  const here = startHref(said, repos, heading, answers, wants, picks);
  const github = `/api/auth/github?redirect=${encodeURIComponent(here)}`;
  const pastedList = pastedRepos(pasted);
  // Says what is kept: every repository asked for until the reads land.
  const keeping_n = said ? 1 : settled ? read.length : repos.length;
  const keepWord =
    keeping_n === 1 ? "Keep this project" : `Keep ${keeping_n} projects`;
  // Back goes one step; not to the agent's line when the agent's link opened this.
  // A sentence has no twelve weeks to go back to.
  const back =
    step === "keep"
      ? askWants
        ? "wants"
        : said
          ? null
          : "reading"
      : step === "wants"
        ? "reading"
        : step === "reading" && !given.length
          ? "agent"
          : null;
  // Emailed, opening the link keeps all of it: the words or repositories,
  // where they're going and the answers. What they want rides in this
  // browser, saved the moment they're signed in.
  const intent = {
    kind: "keepProject",
    payload: {
      ...(said ? { said } : { repos: read.map((p) => p.fullName) }),
      // Left out of the JSON when unset.
      heading: note ?? undefined,
      lines: companyLinesOf(answers),
      picks: picks.length ? picks.map((item) => item.path) : undefined,
    },
  };
  const isAre = keeping_n === 1 ? "it’s" : "they’re";

  const bring = (next: readonly string[]) => {
    setRepos(next);
    setStep("reading");
  };

  return (
    // The sheet mounts inside the nearest [data-instrument] screen.
    <div data-instrument="">
      <Sheet
        title="Start a project"
        hideTitle
        width="wide"
        locked={keeping}
        onClose={() => onClose(kept.current)}
      >
        <div className={sheet["composer"]}>
          <div className={cn(sheet["body"], styles["body"])} key={step}>
            {step === "agent" ? (
              <AgentStep
                pasted={pasted}
                onPaste={setPasted}
                onBring={bring}
                repos={pastedList}
                wants={wants}
              />
            ) : step === "reading" ? (
              <ReadingStep repos={repos} rows={rows} read={read} />
            ) : step === "wants" ? (
              <WantsStep wants={wants} onWants={setWants} />
            ) : (
              <>
                <KeepStep
                  said={said}
                  count={keeping_n}
                  from={
                    said
                      ? { stage: "idea", readings: undefined }
                      : read[0]
                        ? { stage: read[0].stage, readings: read[0].readings }
                        : null
                  }
                  wants={wants}
                  answers={answers}
                  onAnswers={setAnswers}
                  today={today}
                  around={around}
                />
                {picks.length ? (
                  <p className={styles["sentence"]}>
                    {keeping_n > 1
                      ? `${read[0]?.name ?? "The first"} starts with`
                      : "It starts with"}{" "}
                    {picksWords(picks)}.
                  </p>
                ) : null}
                {email && !signedIn ? (
                  <div ref={emailRef} className={styles["email"]}>
                    <EmailDoorField
                      intent={intent}
                      returnTo="/projects"
                      submitLabel="Send link"
                      sentNote={`Open the link and ${isAre} kept, with what you want.`}
                      onSent={() => stashWants(wants)}
                      showLabel
                      startOpen
                    />
                  </div>
                ) : null}
              </>
            )}
          </div>
          <div className={sheet["foot"]}>
            {back ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setEmail(false);
                  setStep(back);
                }}
              >
                Back
              </Button>
            ) : null}
            <span className={styles["spacer"]} />
            {step === "agent" ? (
              <Button
                type="submit"
                form={PASTE_FORM}
                disabled={!pastedList.length}
              >
                Read the last twelve weeks
              </Button>
            ) : step === "reading" ? (
              <Button
                disabled={!read.length}
                onClick={() => setStep(askWants ? "wants" : "keep")}
              >
                {askWants ? "Choose what you want" : "See what’s open"}
              </Button>
            ) : step === "wants" ? (
              // One move: picking is optional, so it never waits on a pick, and
              // its words say where it goes: what's open only once there's a pick.
              <Button onClick={() => setStep("keep")}>
                {wants.length ? "See what’s open" : "Skip to keep"}
              </Button>
            ) : signedIn ? (
              <Button
                onClick={() => void keep()}
                disabled={!said && !read.length}
                working={keeping ? "Keeping" : undefined}
              >
                {keepWord}
              </Button>
            ) : (
              <>
                {email ? null : (
                  <Button variant="ghost" onClick={() => setEmail(true)}>
                    Keep with email
                  </Button>
                )}
                {/* One blue button: the email field's own once it is open. */}
                <ButtonLink
                  href={github}
                  variant={email ? "secondary" : "primary"}
                  onClick={() => markKeepHandoff(here)}
                >
                  <Github aria-hidden="true" />
                  Keep with GitHub
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </Sheet>
    </div>
  );
}

const NO_PICKS: readonly AroundItem[] = [];

/** "Soon Grant, Portfolio Breakfast and 2 more": what it starts with, in one line. */
function picksWords(picks: readonly AroundItem[]): string {
  const names = picks.map((item) => item.title);
  const said = names.length > 3 ? names.slice(0, 2) : names;
  const more = names.length - said.length;
  return new Intl.ListFormat("en-US").format(
    more ? [...said, `${more} more`] : said,
  );
}

const PASTE_FORM = "onboarding-paste-form";

/** A step's one line and its one sentence. */
function Lead({
  line,
  sentence,
  busy,
  figure,
}: {
  line: ReactNode;
  sentence: ReactNode;
  busy?: boolean;
  /** The picture the line is about, beside it: the twelve weeks, read. */
  figure?: ReactNode;
}) {
  return (
    <header
      className={styles["lead"]}
      aria-busy={busy}
      data-figure={figure ? "" : undefined}
    >
      <div className={styles["leadText"]}>
        <h2 className={styles["line"]}>{line}</h2>
        {sentence ? <p className={styles["sentence"]}>{sentence}</p> : null}
      </div>
      {figure}
    </header>
  );
}

/* ---------- 1. your agent ---------- */

function AgentStep({
  pasted,
  onPaste,
  onBring,
  repos,
  wants,
}: {
  pasted: string;
  onPaste: (value: string) => void;
  onBring: (repos: string[]) => void;
  repos: string[];
  wants: readonly Want[];
}) {
  const line = agentLine(wants);
  return (
    <>
      <Lead
        line="Hand this to your agent"
        sentence={
          <>
            It finds what you’re working on and hands back one link to paste
            here. No agent at hand? See{" "}
            <a
              href={`/projects?bring=${EXAMPLE.join(",")}`}
              onClick={(event) => {
                event.preventDefault();
                onBring(EXAMPLE);
              }}
            >
              Buffalo Projects’ own twelve weeks
            </a>
            .
          </>
        }
      />
      <form
        id={PASTE_FORM}
        className={styles["well"]}
        onSubmit={(event) => {
          event.preventDefault();
          if (repos.length) {
            onBring(repos);
          }
        }}
      >
        <div className={styles["say"]}>
          <p className={styles["sayText"]}>{line}</p>
          <CopyButton text={line} label="Copy" variant="secondary" />
        </div>
        <label htmlFor="onboarding-paste" className={styles["paste"]}>
          <span className={styles["pasteLabel"]}>Then paste its link</span>
          <Input
            id="onboarding-paste"
            value={pasted}
            onChange={(event) => onPaste(event.target.value)}
            placeholder="buffaloprojects.com/projects?bring=… or you/repo"
            autoComplete="off"
            maxLength={2000}
          />
        </label>
      </form>
    </>
  );
}

/* ---------- 2. your twelve weeks ---------- */

function ReadingStep({
  repos,
  rows,
  read,
}: {
  repos: readonly string[];
  rows: Readonly<Record<string, Row>>;
  read: readonly RepoPreview[];
}) {
  const pending = repos.filter(
    (repo) => (rows[repo]?.status ?? "reading") === "reading",
  ).length;
  const summary = useMemo(() => summarize(read.map((p) => p.readings)), [read]);
  const { from, days, active, hour } = summary;
  return (
    <CrosshairProvider>
      {read.length ? (
        <Lead
          busy={pending > 0}
          line={
            <>
              <em>{active}</em> of {WINDOW} days worked
            </>
          }
          sentence={[
            read.length === 1 && !pending
              ? "Checked on GitHub just now."
              : `Checked on GitHub just now, across ${times(read.length, "project")}${pending ? `, ${pending} still checking` : ""}.`,
            hour !== null ? `Most of it lands around ${hourWord(hour)}.` : null,
            "Nothing is kept until you say so.",
          ]
            .filter(Boolean)
            .join(" ")}
          figure={<TwelveWeeks from={from} days={days} />}
        />
      ) : (
        <Lead
          busy={pending > 0}
          line={
            pending
              ? `Checking twelve weeks of ${repos.length === 1 ? (repos[0]?.split("/")[1] ?? repos[0]) : times(pending, "repository", "repositories")}`
              : "Nothing could be checked"
          }
          sentence={
            pending
              ? "On GitHub, now. Nothing is kept until you keep it."
              : "GitHub showed none of these as public repositories."
          }
        />
      )}
      <div
        className={styles["table"]}
        role="table"
        aria-label="Checked on GitHub"
      >
        <div className={styles["head"]} role="row">
          <span role="columnheader">Project</span>
          {ROW_VIEWS.map((key) => (
            <span key={key} role="columnheader">
              {FORMULAS[key].name}
            </span>
          ))}
        </div>
        {repos.map((repo) => (
          <RepoRow key={repo} repo={repo} row={rows[repo]} />
        ))}
      </div>
    </CrosshairProvider>
  );
}

/** The one window the reading counts in, everywhere: twelve weeks. */
const WINDOW = 84;

/** One line of facts across every project checked: never a score. */
function summarize(rs: readonly ProjectReadings[]) {
  const days = Array.from({ length: WINDOW }, (_, d) =>
    rs.reduce((n, r) => n + (r.measures.days[d] ?? 0), 0),
  );
  const hours = Array.from({ length: 24 }, (_, h) =>
    rs.reduce(
      (n, r) => n + r.measures.when.reduce((m, row) => m + (row[h] ?? 0), 0),
      0,
    ),
  );
  const total = hours.reduce((a, b) => a + b, 0);
  return {
    from: rs[0]?.from ?? "",
    days,
    active: days.filter(Boolean).length,
    hour: total ? hours.indexOf(Math.max(...hours)) : null,
  };
}

/** Monday-first weekday of an ISO date: 0 for Monday, 6 for Sunday. */
function weekday(iso: string): number {
  return (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
}

/**
 * The twelve weeks as one picture: a column per week, a row per weekday, a
 * cell darker the more projects moved that day. Built for this sheet on the
 * shared heat grid; cells stay square because the grid is sized to them.
 */
function TwelveWeeks({
  from,
  days,
}: {
  from: string;
  days: readonly number[];
}) {
  if (!from) {
    return null;
  }
  const lead = weekday(from);
  const weeks = Math.ceil((lead + days.length) / 7);
  const cells = Array.from({ length: 7 }, (_, row) =>
    Array.from({ length: weeks }, (_, col) => {
      const d = col * 7 + row - lead;
      return d >= 0 && d < days.length ? (days[d] ?? 0) : 0;
    }),
  );
  return (
    <figure
      className={styles["weeks"]}
      style={{ "--weeks": weeks } as CSSProperties}
    >
      <HeatGrid
        label={`${days.filter(Boolean).length} of ${days.length} days worked, a column per week.`}
        cells={cells}
        height={WEEKS_HEIGHT}
        tip={(row, col) => {
          const d = col * 7 + row - lead;
          return d >= 0 && d < days.length
            ? {
                when: dayWord(from, d),
                value: days[d]
                  ? `${times(days[d] ?? 0, "project")} moved`
                  : "No work",
              }
            : null;
        }}
      />
      <figcaption className={styles["weeksAxis"]}>
        <span>12 weeks ago</span>
        <span>Today</span>
      </figcaption>
    </figure>
  );
}

const WEEKS_HEIGHT = 7 * 14;

/** The three measures a row keeps in the modal, named once in the head. */
const ROW_VIEWS = ["days", "happened", "agents"] as const;

/**
 * A row's figure in the reading's one window: days worked and days something
 * went live, out of the same twelve weeks the headline counts. Agent help
 * keeps its ring, which already spans the twelve weeks.
 */
function inWindow(
  key: (typeof ROW_VIEWS)[number],
  preview: RepoPreview,
): { value: string; sub: string } | null {
  const r = preview.readings;
  if (key === "days") {
    return {
      value: String(r.measures.days.filter((n) => n > 0).length),
      sub: `of ${WINDOW} days`,
    };
  }
  if (key === "happened") {
    return {
      value: String(r.lanes.live.filter((n) => n > 0).length),
      sub: `of ${WINDOW} days`,
    };
  }
  return null;
}

/** Where a Live Stage came from: the last day GitHub shows it going live. */
function liveFrom(preview: RepoPreview): string | null {
  if (preview.stage !== "live") {
    return null;
  }
  const lane = preview.readings.lanes.live;
  const last = lane.reduce((at, n, d) => (n > 0 ? d : at), -1);
  return last >= 0
    ? `went live ${dateWord(preview.readings.from, last)}`
    : "went live over 12 weeks ago";
}

/**
 * A repository checked: its Stage and name, then each measure as a figure
 * with its words. The head names the columns once; on a phone, where there is
 * no head, each cell names itself.
 */
function RepoRow({ repo, row }: { repo: string; row: Row | undefined }) {
  const preview = row?.status === "read" ? row.preview : null;
  const [owner = "", name = repo] = repo.split("/");
  const views = preview ? measureViews(preview.readings) : [];
  const live = preview ? liveFrom(preview) : null;
  return (
    <div
      className={styles["row"]}
      role="row"
      data-quiet={preview?.readings.quiet ? "" : undefined}
    >
      <div className={styles["who"]} role="rowheader">
        <a
          href={preview?.url ?? `https://github.com/${repo}`}
          className={styles["name"]}
          target="_blank"
          rel="noreferrer"
        >
          {preview?.name ?? name}
        </a>
        <span className={styles["owner"]}>
          <BrandMark name="github" label="From GitHub" size={12} />
          {owner}
        </span>
        {preview ? (
          <span className={styles["stage"]}>
            <StageGlyph stage={preview.stage} word />
            {live ? <span className={styles["stageFrom"]}>{live}</span> : null}
          </span>
        ) : (
          <Skeleton variant="text" className={styles["glyphSkeleton"]} />
        )}
      </div>
      {row?.status === "failed" ? (
        <p className={styles["rowNote"]} role="cell">
          {row.error}
        </p>
      ) : (
        ROW_VIEWS.map((key) => {
          const view = views.find((v) => v.key === key);
          const windowed = preview ? inWindow(key, preview) : null;
          return (
            <div key={key} className={styles["cell"]} role="cell">
              {view && preview ? (
                <>
                  <span className={styles["cellName"]}>
                    {FORMULAS[key].name}
                  </span>
                  <span className={styles["figureLine"]}>
                    <span className={styles["figure"]}>
                      {windowed?.value ?? view.value}
                    </span>
                    <span className={styles["sub"]}>
                      {windowed?.sub ?? view.sub}
                    </span>
                  </span>
                  {windowed ? null : view.chart(ROW_CHART, preview.name)}
                </>
              ) : (
                <Skeleton variant="block" className={styles["cellSkeleton"]} />
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

/* ---------- 3. what you want ---------- */

function WantsStep({
  wants,
  onWants,
}: {
  wants: readonly Want[];
  onWants: (wants: Want[]) => void;
}) {
  return (
    <>
      <Lead
        line="What do you want from Buffalo?"
        sentence="Pick any. Only you and your agent see this, and you can change it any time."
      />
      <WantsChoice wants={wants} onWants={onWants} />
    </>
  );
}

/* ---------- 4. what's open, then keep ---------- */

const KIND_WORD: Readonly<Record<MoneyKind, string>> = {
  grants: "in grants",
  investment: "in investment",
  loans: "in loans",
  programs: "in program awards",
};

/** The kinds in the order totals are said. */
const KIND_ORDER: readonly MoneyKind[] = [
  "grants",
  "investment",
  "loans",
  "programs",
];

const SMALL = [
  "no",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
];

/** "two", "12": small counts in words, as a person says them. */
function countWord(n: number): string {
  return SMALL[n] ?? String(n);
}

/** "$120,000": a stated amount in whole dollars, never shortened. */
function dollars(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}

/**
 * The stated amounts of the programs whose rules fit, in plain words: "Up to
 * $120,000 in loans across two of them. The other two state no amount."
 * Counted only over programs whose own page states an amount. Nothing when
 * none does.
 */
export function amountWords(
  meets: readonly Pick<RouteStop, "kind" | "award">[],
): string[] {
  const met = meets.length;
  const stated = KIND_ORDER.flatMap((kind) => {
    const of = meets.filter(
      (s) => moneyKind(s.kind) === kind && (s.award?.amount ?? 0) > 0,
    );
    return of.length
      ? [
          {
            kind,
            amount: of.reduce((n, s) => n + (s.award?.amount ?? 0), 0),
            programs: of.length,
          },
        ]
      : [];
  });
  if (!stated.length) {
    return [];
  }
  const words = stated.map(
    (t) =>
      `Up to ${dollars(t.amount)} ${KIND_WORD[t.kind]}${
        met === 1
          ? ""
          : t.programs === met
            ? ` across all ${countWord(met)}`
            : ` across ${countWord(t.programs)} of them`
      }.`,
  );
  const rest = met - stated.reduce((n, t) => n + t.programs, 0);
  return rest > 0
    ? [
        ...words,
        `The other ${rest === 1 ? "one states" : `${countWord(rest)} state`} no amount.`,
      ]
    : words;
}

/** Their sentence, quoted back, short enough for one line. */
export function quoted(said: string): string {
  const words = said.trim().replace(/\s+/gu, " ");
  return `“${words.length > 80 ? `${words.slice(0, 79).trimEnd()}…` : words}”`;
}

function KeepStep({
  said = "",
  count,
  from,
  wants,
  answers,
  onAnswers,
  today,
  around,
}: {
  /** The sentence being kept, said back so they know what they keep. */
  said?: string;
  count: number;
  from: RouteFrom | null;
  wants: readonly Want[];
  answers: FundingAnswers;
  onAnswers: (answers: FundingAnswers) => void;
  today: string;
  around: Around;
}) {
  const route = useFundingRoute(wants, answers, today);
  const them = count > 1 ? "them" : "it";
  // A sentence has nothing to check: keep says it back instead.
  const keepLine = said
    ? `Keep ${quoted(said)} as an Idea only you see.`
    : `Keep ${them} and ${count > 1 ? "they’re" : "it’s"} checked again every night.`;
  if (!wants.length) {
    return (
      <Lead
        line={
          said ? (
            `Keep ${quoted(said)}`
          ) : count > 1 ? (
            <>
              Keep these <em>{count}</em>, privately
            </>
          ) : (
            "Keep it, privately"
          )
        }
        sentence={`${said ? "An Idea only you see until you share it." : `Only you see ${them}, checked again every night.`} Say what you want from Buffalo any time to see what’s open.`}
      />
    );
  }
  // Funding alone: the deciding question first, with nothing counted above
  // it; once answered, what fits, in plain words.
  if (route && wants.length === 1) {
    const met = route.meets.length;
    const asking = route.nextFact !== null && Object.keys(answers).length === 0;
    const fits = count > 1 ? "these projects" : "this project";
    return (
      <>
        {asking && route.nextFact ? (
          <Lead
            line={route.nextFact.question}
            sentence={`It decides ${times(route.nextFact.decides, "program")} open in Buffalo and WNY. Only you see your answer.${said ? ` ${keepLine}` : ""}`}
          />
        ) : (
          <Lead
            line={
              met ? (
                <>
                  <em>{met}</em>{" "}
                  {met === 1
                    ? "program’s stated rules fit"
                    : "programs’ stated rules fit"}{" "}
                  {fits} today
                </>
              ) : (
                <>
                  <em>{route.open.length}</em>{" "}
                  {route.open.length === 1 ? "program needs" : "programs need"}{" "}
                  one answer
                </>
              )
            }
            sentence={[
              ...amountWords(route.meets),
              route.next
                ? `Next deadline: ${route.next.name}, in ${times(route.next.daysLeft ?? 0, "day")}.`
                : null,
              keepLine,
            ]
              .filter(Boolean)
              .join(" ")}
          />
        )}
        <RouteView
          route={route}
          now={from ? <StageGlyph stage={from.stage} word /> : null}
          nowWord={from?.stage ?? "unchecked"}
          to="Funding"
          answers={answers}
          onAnswer={onAnswers}
          night={around.night}
          asked={asking}
        />
      </>
    );
  }
  return (
    <>
      <Lead
        line={routeLine(wants, from, route, around)}
        sentence={[
          route?.next
            ? `Next deadline: ${route.next.name}, in ${times(route.next.daysLeft ?? 0, "day")}.`
            : null,
          keepLine,
        ]
          .filter(Boolean)
          .join(" ")}
      />
      <RouteRows wants={wants} from={from} route={route} around={around} />
    </>
  );
}
