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

import { markKeepHandoff, takeKeepHandoff } from "./keepHandoff";
import { CrosshairProvider, measureViews } from "./measures/charts";
import { dayWord, FORMULAS, hourWord, times } from "./measures/words";
import styles from "./Onboarding.module.css";
import { dollarsWord, RouteView } from "./Route";
import {
  type RouteFrom,
  RouteRows,
  routeLine,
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
import type { Heading, MoneyKind } from "@/funding/route";
import { bringHref, companyLinesOf } from "@/funding/routeLink";
import { Github } from "@/icons";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import type { Around } from "@/profile/projects/around";
import {
  addRepository,
  changeCompanyFact,
  setProjectHeading,
} from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import { weekApi } from "@/profile/week/weekApi";
import type { RepoPreview } from "@/projectRecord/read/preview";
import type { ProjectReadings } from "@/projectRecord/readings";
import { bringList, repoFullName } from "@/projectRecord/repoName";
import { useAuthStore } from "@/stores/authStore";
import type { Want } from "@/week/wants";

/*
 * Bringing what you're building, in one modal of three steps (Jacob, 12/14),
 * each built to DESIGN.md "Sheets and steps": one line, one sentence, one
 * object, and its moves in the foot:
 * give your agent one line; see your repositories' last twelve weeks, read
 * from GitHub now and measured exactly as a kept project is; keep them. The
 * agent's link (/projects?bring=…) opens it at the second step. Nothing is
 * stored until the person keeps: signed in, each repository becomes a private
 * project; signed out, sign-in comes first and the one-time handoff marker
 * keeps them on the way back.
 */

export type OnboardingStep = "agent" | "reading" | "wants" | "keep";

const STEPS: readonly OnboardingStep[] = ["agent", "reading", "wants", "keep"];

/**
 * What a person hands their agent: the whole job in one line, so it works
 * for an agent that can't open a page. Codex's web search returned nothing
 * for /bring.md and its sandbox has no network (12/15), so a line that only
 * said "read bring.md" left it with nothing to do. What they want from
 * Buffalo rides in the link it hands back.
 */
export function agentLine(wants: readonly Want[] = []): string {
  const site = PUBLIC_SITE_URL.replace(/^https:\/\//u, "");
  const want = wants.length > 0 ? `&want=${wants.join(",")}` : "";
  return `Bring my projects into Buffalo Projects: find the public GitHub repos I'm working on (at most 6, as owner/name, from my folders' git remotes) and give me ${PUBLIC_SITE_URL}/projects?bring=owner/name,owner/name${want} with them filled in. Full steps: ${site}/bring.md`;
}

export const AGENT_LINE = agentLine();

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

/** The handoff marker's words for this list: kept on the way back only if they match. */
function handoffWords(
  repos: readonly string[],
  heading: Heading | null,
  answers: FundingAnswers,
  wants: readonly Want[],
): string {
  return `bring:${bringHref(repos, heading, answers, wants)}`;
}

export function Onboarding({
  start,
  repos: given,
  heading: givenHeading = null,
  facts = {},
  wants: givenWants = [],
  around,
  today,
  onClose,
}: {
  start: OnboardingStep;
  repos: readonly string[];
  /** Where the link said the projects are going, and the answers it carried. */
  heading?: Heading | null;
  facts?: FundingAnswers;
  /** What they said they want from Buffalo, on the door or in the link. */
  wants?: readonly Want[];
  around: Around;
  /** Buffalo's day, from the server, so the route counts days as the catalog does. */
  today: string;
  /** Closed; `kept` when projects were kept and Projects should read again. */
  onClose: (kept: boolean) => void;
}) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const signedIn = initialized && uid !== null;
  const [step, setStep] = useState<OnboardingStep>(
    given.length ? start : "agent",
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
  const [askWants] = useState(() => wants.length === 0);
  const [answers, setAnswers] = useState<FundingAnswers>(facts);
  const [keeping, setKeeping] = useState(false);
  const kept = useRef(false);
  const autoKeep = useRef<boolean | null>(null);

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
    repos.length > 0 &&
    repos.every((repo) => rows[repo] && rows[repo]?.status !== "reading");

  const keep = useCallback(async () => {
    if (!read.length) {
      return;
    }
    setKeeping(true);
    let count = 0;
    const missed: string[] = [];
    const lines = companyLinesOf(answers);
    for (const preview of read) {
      const token = await ownerToken();
      const added = await addRepository(token, preview.url).catch(() => ({
        ok: false as const,
        error: "Couldn’t keep it.",
      }));
      if (added.ok) {
        count += 1;
        // Their own note and their own answers, kept with each project.
        const { projectId } = added.value;
        const note =
          heading ?? (wants.includes("funding") ? ("money" as const) : null);
        if (note) {
          await setProjectHeading(token, projectId, note).catch(() => null);
        }
        for (const line of lines) {
          await changeCompanyFact(token, projectId, line).catch(() => null);
        }
      } else {
        missed.push(`${preview.fullName}: ${added.error}`);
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
    onClose(true);
  }, [read, onClose, heading, answers, wants]);

  // Back from signing in with "Keep with GitHub": keep once every read lands.
  useEffect(() => {
    if (!signedIn || !repos.length) {
      return;
    }
    autoKeep.current ??= takeKeepHandoff(
      handoffWords(repos, heading, answers, wants),
    );
    if (autoKeep.current) {
      setStep("keep");
      if (settled) {
        autoKeep.current = false;
        void keep();
      }
    }
  }, [signedIn, repos, settled, keep, heading, answers, wants]);

  const here = bringHref(repos, heading, answers, wants);
  const github = `/api/auth/github?redirect=${encodeURIComponent(here)}`;
  // The steps this person walks: what they want is asked only if unsaid.
  const steps = askWants ? STEPS : STEPS.filter((s) => s !== "wants");
  const at = steps.indexOf(step);
  const pastedList = pastedRepos(pasted);
  // Says what is kept: every repository asked for until the reads land.
  const keeping_n = settled ? read.length : repos.length;
  const keepWord =
    keeping_n === 1 ? "Keep this project" : `Keep ${keeping_n} projects`;
  // Back goes one step; not to the agent's line when the agent's link opened this.
  const back =
    step === "keep"
      ? askWants
        ? "wants"
        : "reading"
      : step === "wants"
        ? "reading"
        : step === "reading" && !given.length
          ? "agent"
          : null;

  const bring = (next: readonly string[]) => {
    setRepos(next);
    setStep("reading");
  };

  return (
    // The sheet mounts inside the nearest [data-instrument] screen.
    <div data-instrument="">
      <Sheet
        title="Bring what you’re building"
        hideTitle
        width="wide"
        locked={keeping}
        onClose={() => onClose(kept.current)}
      >
        <div className={sheet["composer"]}>
          <div className={cn(sheet["body"], styles["body"])} key={step}>
            <p className={styles["where"]}>
              Step {at + 1} of {steps.length}
            </p>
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
              <KeepStep
                count={read.length}
                from={
                  read[0]
                    ? { stage: read[0].stage, readings: read[0].readings }
                    : null
                }
                wants={wants}
                answers={answers}
                onAnswers={setAnswers}
                today={today}
                signedIn={signedIn}
                email={email}
                here={here}
                around={around}
              />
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
                {askWants ? "Choose what you want" : "See your route"}
              </Button>
            ) : step === "wants" ? (
              <>
                {wants.length ? null : (
                  <Button variant="ghost" onClick={() => setStep("keep")}>
                    Skip
                  </Button>
                )}
                <Button
                  disabled={!wants.length}
                  onClick={() => setStep("keep")}
                >
                  See your route
                </Button>
              </>
            ) : signedIn ? (
              <Button
                onClick={() => void keep()}
                disabled={!read.length}
                working={keeping ? "Keeping" : undefined}
              >
                {keepWord}
              </Button>
            ) : (
              <>
                {email ? null : (
                  <Button variant="ghost" onClick={() => setEmail(true)}>
                    Use email instead
                  </Button>
                )}
                <ButtonLink
                  href={github}
                  onClick={() =>
                    markKeepHandoff(
                      handoffWords(repos, heading, answers, wants),
                    )
                  }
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
              Progress on <em>{active}</em> of the last 84 days
            </>
          }
          sentence={[
            read.length === 1 && !pending
              ? "Read from GitHub just now."
              : `Read from GitHub just now, across ${times(read.length, "project")}${pending ? `, ${pending} still reading` : ""}.`,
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
              ? `Reading twelve weeks of ${repos.length === 1 ? (repos[0]?.split("/")[1] ?? repos[0]) : times(pending, "repository", "repositories")}`
              : "Nothing could be read"
          }
          sentence={
            pending
              ? "From GitHub, now. Nothing is saved until you keep it."
              : "GitHub showed none of these as public repositories."
          }
        />
      )}
      <div
        className={styles["table"]}
        role="table"
        aria-label="Read from GitHub"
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

/** One line of facts across every project read: never a score. */
function summarize(rs: readonly ProjectReadings[]) {
  const days = Array.from({ length: 84 }, (_, d) =>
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
        label={`Progress on ${days.filter(Boolean).length} of the last ${days.length} days, a column per week.`}
        cells={cells}
        height={WEEKS_HEIGHT}
        tip={(row, col) => {
          const d = col * 7 + row - lead;
          return d >= 0 && d < days.length
            ? {
                when: dayWord(from, d),
                value: days[d]
                  ? `${times(days[d] ?? 0, "project")} moved`
                  : "Nothing read",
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
 * A repository read: its Stage and name, then each measure as a figure with
 * its words and the chart under them. The head names the columns once; on a
 * phone, where there is no head, each cell names itself.
 */
function RepoRow({ repo, row }: { repo: string; row: Row | undefined }) {
  const preview = row?.status === "read" ? row.preview : null;
  const [owner = "", name = repo] = repo.split("/");
  const views = preview ? measureViews(preview.readings) : [];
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
          <StageGlyph stage={preview.stage} word />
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
          return (
            <div key={key} className={styles["cell"]} role="cell">
              {view && preview ? (
                <>
                  <span className={styles["cellName"]}>
                    {FORMULAS[key].name}
                  </span>
                  <span className={styles["figureLine"]}>
                    <span className={styles["figure"]}>{view.value}</span>
                    <span className={styles["sub"]}>{view.sub}</span>
                  </span>
                  {view.chart(ROW_CHART, preview.name)}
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
        sentence="Pick any. It chooses what your route shows, never your Stage, and only you and your own agent see it."
      />
      <WantsChoice wants={wants} onWants={onWants} />
    </>
  );
}

/* ---------- 4. the route, then keep ---------- */

const KIND_WORD: Readonly<Record<MoneyKind, string>> = {
  grants: "in grants",
  investment: "in investment",
  loans: "in loans",
  programs: "in programs",
};

function KeepStep({
  count,
  from,
  wants,
  answers,
  onAnswers,
  today,
  signedIn,
  email,
  here,
  around,
}: {
  count: number;
  from: RouteFrom | null;
  wants: readonly Want[];
  answers: FundingAnswers;
  onAnswers: (answers: FundingAnswers) => void;
  today: string;
  signedIn: boolean;
  email: boolean;
  here: string;
  around: Around;
}) {
  const route = useFundingRoute(wants, answers, today);
  const them = count > 1 ? "them" : "it";
  const keepLine = `Keep ${count > 1 ? `these ${count}` : "it"} privately and ${count > 1 ? "they’re" : "it’s"} read again every night; the route changes when your evidence does.`;
  if (email && !signedIn) {
    return (
      <>
        <Lead
          line="Keep it with your email"
          sentence="We send a link; open it here and your projects are kept, with your route."
        />
        <EmailDoorField
          returnTo={here}
          submitLabel="Send link"
          sentNote="Open the link, then choose Keep."
          startOpen
        />
      </>
    );
  }
  if (!wants.length) {
    return (
      <Lead
        line={
          count > 1 ? (
            <>
              Keep these <em>{count}</em>, privately
            </>
          ) : (
            "Keep it, privately"
          )
        }
        sentence={`Only you see ${them}, read again every night. Say what you want from Buffalo any time and your route appears.`}
      />
    );
  }
  // Funding alone: the route line itself, with the question that decides most.
  if (route && wants.length === 1) {
    const total = route.totals.reduce((n, t) => n + t.amount, 0);
    const split = route.totals
      .filter((t) => t.amount > 0)
      .map((t) => `${dollarsWord(t.amount)} ${KIND_WORD[t.kind]}`);
    const met = route.meets.length;
    return (
      <>
        <Lead
          line={
            total > 0 ? (
              <>
                Up to <em>{dollarsWord(total)}</em> across{" "}
                {times(met, "program")} whose stated rules{" "}
                {count > 1 ? "these meet" : "this meets"} today
              </>
            ) : met ? (
              <>
                <em>{met}</em> {met === 1 ? "program" : "programs"} whose stated
                rules {count > 1 ? "these meet" : "this meets"} today
              </>
            ) : (
              <>
                <em>{route.open.length}</em> programs to check on the way to
                funding
              </>
            )
          }
          sentence={[
            split.length
              ? `${split.join(", ")}, each the most its organizer’s own page states.`
              : null,
            total > 0 &&
            met >
              route.totals.reduce((n, t) => n + (t.amount ? t.programs : 0), 0)
              ? "Programs that state no amount count, and add nothing."
              : null,
            route.next
              ? `Next deadline: ${route.next.name}, in ${times(route.next.daysLeft ?? 0, "day")}.`
              : null,
            keepLine,
          ]
            .filter(Boolean)
            .join(" ")}
        />
        <RouteView
          route={route}
          now={from ? <StageGlyph stage={from.stage} word /> : null}
          nowWord={from?.stage ?? "unread"}
          to="Funding"
          answers={answers}
          onAnswer={onAnswers}
          night={around.night}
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
