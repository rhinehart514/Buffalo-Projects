"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { z } from "zod";

import form from "../organizations/OrganizationForms.module.css";

import styles from "./PostJob.module.css";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { stashDoorSaid } from "@/emailDoor/client";
import { doorIntent } from "@/emailDoor/contracts";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { shortPay } from "@/jobs/shortPay";
import { cn } from "@/lib/utils";
import { OFFERING_DESCRIPTION_MAX } from "@/organizationRecord/offeringContracts";
import type { jobPostDoor } from "@/organizations/employerPost";
import {
  employerContextSchema,
  employerPostResultSchema,
  employerPostSchema,
  pastedPostingSchema,
  type EmployerContext,
  type EmployerPost,
  type PostingRead,
  type ReadField,
} from "@/organizations/employerPostContracts";
import { readApply, tidyLink } from "@/organizations/offeringInput";
import { FewPeople, PayField } from "@/profile/OfferingComposer";
import { getIdToken } from "@/services/http/getIdToken";
import { useAuthStore } from "@/stores/authStore";

const LEDE =
  "Paste the posting you already have, or a link to it. It’s free, and people apply straight to you.";

const UNREAD = {
  blocked:
    "That page wouldn’t open for us. Paste the job’s words here instead.",
  several: "That page lists several jobs. Paste the link to one of them.",
  empty:
    "We couldn’t find a posting on that page. Paste the job’s words here instead.",
} as const;

const NOTHING_READ: PostingRead = {
  title: null,
  employer: null,
  pay: null,
  location: null,
  apply: null,
  description: "",
};

/**
 * How long reading may take before we go on with the words as pasted. A slow
 * read must never leave someone watching a spinner with nothing to do.
 */
const READ_LIMIT_MS = 12_000;

const errorSchema = z.object({ error: z.string() });

async function errorOf(response: Response, fallback: string): Promise<string> {
  const parsed = errorSchema.safeParse(await response.json().catch(() => null));
  return parsed.success ? parsed.data.error : fallback;
}

/**
 * Post a job, start to finish on one page: paste it, check what we read, then
 * post it (signed in) or confirm it by email. Nothing is stored until the
 * person asks for it to be posted.
 */
export function PostJob({
  waiting,
  employer = "",
}: {
  readonly waiting: boolean;
  /** An employer to start from, when arriving from its page. */
  readonly employer?: string;
}) {
  const [read, setRead] = useState<PostingRead | null>(null);
  // A job sent for a person to check, kept to show back what was sent.
  const [sent, setSent] = useState<SentJob | null>(null);

  if (waiting || sent) {
    return <Waiting job={sent} />;
  }
  return (
    <FormPage
      align="top"
      title={read ? "Check your job" : "Post a job"}
      lede={read ? checkLede(read) : LEDE}
    >
      {read ? (
        <JobForm
          read={read}
          employer={employer}
          onBack={() => setRead(null)}
          onSent={setSent}
        />
      ) : (
        <Paste onRead={setRead} />
      )}
      <p className={styles["host"]}>
        Hosting an event instead? <Link href="/events/host">List it here</Link>
      </p>
    </FormPage>
  );
}

/** What the person has been told is on the form, said only when it is true. */
function checkLede(read: PostingRead): string {
  if (read.title || read.employer || read.pay || read.location || read.apply) {
    return "We filled in what your posting says. Anything it didn’t say is yours to add.";
  }
  return read.description
    ? "We kept your words as the job. Fill in the rest below."
    : "Fill in the job below. People apply straight to you.";
}

/** The job as it was sent, for the page that says where it stands. */
export interface SentJob {
  readonly title: string;
  readonly employer: string;
  readonly pay: string | null;
  readonly location: string | null;
  readonly apply: string;
  readonly description: string;
}

/**
 * Where a job stands once a person has to check it. With the job in hand it
 * is shown as it will read; opened from the email link on another device it
 * is not known, and the page says only what it can.
 */
export function Waiting({ job }: { readonly job: SentJob | null }) {
  return (
    <FormPage
      align="top"
      title="We have your job"
      lede={
        job
          ? `A person checks that you’re with ${job.employer}, usually within a day. Then it goes live.`
          : "A person checks that you’re with the employer, usually within a day. Then it goes live."
      }
    >
      {job ? (
        <article
          className={styles["asRead"]}
          aria-label="Your job as it will read"
        >
          <h2>{job.title}</h2>
          <p className={styles["asReadMeta"]}>
            {[job.employer, job.location].filter(Boolean).join(" · ")}
          </p>
          <p className={styles["asReadMeta"]}>
            {job.pay ? shortPay(job.pay) : "No pay stated"}
          </p>
          <p className={styles["asReadMeta"]}>Apply: {job.apply}</p>
          <p className={styles["asReadWords"]}>{job.description}</p>
        </article>
      ) : null}
      <p className={styles["change"]}>
        To change it or take it back,{" "}
        <Link href="/about#contact">write to us</Link>. Until a person has
        checked it, nothing is public.
      </p>
      <div className={styles["moves"]}>
        <ButtonLink href="/jobs">See Buffalo jobs</ButtonLink>
        <ButtonLink variant="secondary" href="/employers">
          Post another
        </ButtonLink>
      </div>
    </FormPage>
  );
}

function Paste({ onRead }: { readonly onRead: (read: PostingRead) => void }) {
  const [pasted, setPasted] = useState("");
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // A link that wouldn't open is still where people apply.
  const [unopened, setUnopened] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pasted.trim().length < 3) {
      setProblem("Paste a link or the job’s words.");
      return;
    }
    setWorking(true);
    setProblem(null);
    try {
      const response = await fetch("/api/employers/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pasted }),
        signal: AbortSignal.timeout(READ_LIMIT_MS),
      });
      if (!response.ok) {
        setProblem(await errorOf(response, "That didn’t read. Try again."));
        return;
      }
      const result = pastedPostingSchema.parse(await response.json());
      if (result.status === "unread") {
        setProblem(UNREAD[result.why]);
        if (result.why !== "several") {
          setUnopened(tidyLink(pasted));
          setPasted("");
        }
        return;
      }
      onRead(withLink(result.posting, unopened));
    } catch {
      // Reading is a help, never a gate: go on with the words as pasted.
      onRead(
        withLink(
          { ...NOTHING_READ, description: tidyLink(pasted) ? "" : pasted },
          tidyLink(pasted) ?? unopened,
        ),
      );
    } finally {
      setWorking(false);
    }
  }

  return (
    <form
      noValidate
      className={cn(form["plate"], styles["task"])}
      onSubmit={(event) => void submit(event)}
    >
      <Field.Root className={form["field"]}>
        <Field.Label className={form["label"]}>Your job posting</Field.Label>
        <Textarea
          className={styles["paste"]}
          rows={7}
          maxLength={20_000}
          placeholder="A link, or the words from your sign, email or Facebook post"
          value={pasted}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? "paste-problem" : undefined}
          onChange={(event) => {
            setPasted(event.target.value);
            setProblem(null);
          }}
        />
        {problem ? (
          <p id="paste-problem" role="alert" className={form["problem"]}>
            {problem}
          </p>
        ) : null}
      </Field.Root>
      <div className={form["foot"]}>
        <p className={form["promise"]}>Nothing is saved yet.</p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => onRead(withLink(NOTHING_READ, unopened))}
        >
          Write it from scratch
        </Button>
        <Button type="submit" status={working ? "pending" : undefined}>
          Read it
        </Button>
      </div>
    </form>
  );
}

function withLink(read: PostingRead, link: string | null): PostingRead {
  return read.apply || !link
    ? read
    : { ...read, apply: { value: link, quote: link } };
}

type Draft = {
  title: string;
  employer: string;
  website: string;
  /** null: figures that can't be read as pay yet. */
  pay: string | null;
  fewPeople: boolean;
  location: string;
  apply: string;
  description: string;
};
type Problems = Partial<Record<keyof Draft, string>>;

/** What is missing, said in plain words under each field. */
export function jobProblems(draft: Draft): Problems {
  const problems: Problems = {};
  if (!draft.title.trim()) {
    problems.title = "Name the job.";
  }
  if (draft.employer.trim().length < 2) {
    problems.employer = "Say who is hiring.";
  }
  if (draft.website.trim() && !tidyLink(draft.website)) {
    problems.website = "That doesn’t look like a website.";
  }
  if (draft.pay === null) {
    problems.pay = "Use figures, like 19 to 21. A higher figure goes second.";
  } else if (!draft.pay.trim() && !draft.fewPeople) {
    problems.pay =
      "Say what it pays. New York requires it from employers with four or more people.";
  }
  if (!readApply(draft.apply)) {
    problems.apply = draft.apply.trim()
      ? "That isn’t a link, an email or a phone number."
      : "Say where people apply: a link, an email or a phone number.";
  }
  if (!draft.description.trim()) {
    problems.description = "Say what the person will do.";
  }
  return problems;
}

/** The draft as `/employers` posts it, or null while something is missing. */
export function employerPostOf(id: string, draft: Draft): EmployerPost | null {
  const apply = readApply(draft.apply);
  const pay = draft.pay?.trim() || null;
  const parsed = employerPostSchema.safeParse({
    employer: {
      name: draft.employer.trim(),
      website: tidyLink(draft.website),
    },
    job: {
      id,
      fields: {
        title: draft.title,
        kind: "job",
        description: draft.description,
        audience: "",
        action: "Apply",
        deadline: null,
        maintainerId: null,
        url: apply?.url ?? null,
        applyEmail: apply?.applyEmail ?? null,
        applyPhone: apply?.applyPhone ?? null,
        pay,
        payException: pay ? null : "under_four_employees",
        location: draft.location.trim() || null,
      },
    },
  });
  return parsed.success && Object.keys(jobProblems(draft)).length === 0
    ? parsed.data
    : null;
}

const money = (value: number, period: "hour" | "year") =>
  value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: period === "hour" && value % 1 ? 2 : 0,
    maximumFractionDigits: period === "hour" ? 2 : 0,
  });

/** What we list about this employer and role, asked as they are named. */
function useEmployerContext(
  employer: string,
  title: string,
): EmployerContext | null {
  const [context, setContext] = useState<EmployerContext | null>(null);
  useEffect(() => {
    if (employer.trim().length < 2 && title.trim().length < 3) {
      setContext(null);
      return undefined;
    }
    const stop = new AbortController();
    const timer = window.setTimeout(() => {
      const asked = new URLSearchParams({ employer, title });
      fetch(`/api/employers/context?${asked}`, { signal: stop.signal })
        .then(async (response) =>
          setContext(
            response.ok
              ? employerContextSchema.parse(await response.json())
              : null,
          ),
        )
        // The form works without it.
        .catch(() => undefined);
    }, 400);
    return () => {
      window.clearTimeout(timer);
      stop.abort();
    };
  }, [employer, title]);
  return context;
}

function JobForm({
  read,
  employer,
  onBack,
  onSent,
}: {
  readonly read: PostingRead;
  readonly employer: string;
  readonly onBack: () => void;
  readonly onSent: (job: SentJob) => void;
}) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  const initialize = useAuthStore((state) => state.initialize);
  const [postId] = useState(() => globalThis.crypto.randomUUID());
  const [draft, setDraft] = useState<Draft>({
    title: read.title?.value ?? "",
    employer: read.employer?.value ?? employer,
    website: "",
    pay: read.pay?.value ?? "",
    fewPeople: false,
    location: read.location?.value ?? "",
    apply: read.apply?.value ?? "",
    description: read.description,
  });
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  // Checked and ready, waiting on an email address. Any change checks again.
  const [ready, setReady] = useState<EmployerPost | null>(null);
  const door = useRef<HTMLDivElement>(null);
  const context = useEmployerContext(draft.employer, draft.title);
  const organization = context?.organization ?? null;
  const market = context?.market ?? null;

  useEffect(() => {
    void initialize();
  }, [initialize]);
  useEffect(() => {
    if (ready) {
      door.current?.querySelector("input")?.focus();
    }
  }, [ready]);

  function change(next: Partial<Draft>) {
    setDraft((now) => ({ ...now, ...next }));
    setReady(null);
    setProblems((now) => ({
      ...now,
      ...Object.fromEntries(Object.keys(next).map((key) => [key, undefined])),
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const found = jobProblems(draft);
    setProblems(found);
    const [first] = Object.keys(found);
    if (first) {
      event.currentTarget
        .querySelector<HTMLElement>(
          `[data-part="${first}"] :is(input, textarea)`,
        )
        ?.focus();
      return;
    }
    const post = employerPostOf(postId, draft);
    if (!post) {
      setError("Something here is too long to post. Shorten it and try again.");
      return;
    }
    if (!user) {
      setReady(post);
      return;
    }
    setWorking(true);
    try {
      const token = await getIdToken();
      const response = await fetch("/api/employers/post", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token ?? ""}`,
        },
        body: JSON.stringify(post),
      });
      if (!response.ok) {
        setError(
          await errorOf(response, "That didn’t post. Try again in a moment."),
        );
        return;
      }
      const result = employerPostResultSchema.parse(await response.json());
      if (result.status === "held") {
        setError(result.said);
        return;
      }
      // A job waiting on a person stays here, shown back as it will read; a
      // live one goes to its page, which says how to change or close it.
      if (result.status === "review") {
        onSent({
          title: draft.title.trim(),
          employer: draft.employer.trim(),
          pay: draft.pay?.trim() || null,
          location: draft.location.trim() || null,
          apply: draft.apply.trim(),
          description: draft.description.trim(),
        });
        return;
      }
      stashDoorSaid(result.said);
      router.push(result.returnTo);
    } catch {
      setError("That didn’t post. Everything you wrote is still here.");
    } finally {
      setWorking(false);
    }
  }

  const same = organization?.listed.find((role) => role.same);
  return (
    <div className={cn(form["plate"], styles["task"])}>
      <form
        noValidate
        id="post-job"
        className={form["fields"]}
        onSubmit={(event) => void submit(event)}
      >
        <Part
          name="title"
          label="Job"
          problem={problems.title}
          from={read.title}
        >
          <Input
            maxLength={160}
            autoComplete="off"
            placeholder="Line cook"
            value={draft.title}
            aria-invalid={problems.title ? true : undefined}
            onChange={(event) => change({ title: event.target.value })}
          />
        </Part>
        <Part
          name="employer"
          label="Who’s hiring"
          problem={problems.employer}
          // One line often names both; it is quoted once, under the job.
          from={
            read.employer?.quote === read.title?.quote ? null : read.employer
          }
          note={
            organization ? (
              <>
                We have a page for{" "}
                <Link href={organization.href}>{organization.name}</Link>.
                {same ? (
                  <>
                    {" "}
                    It already lists <Link href={same.href}>{same.title}</Link>.
                    Yours will take its place.
                  </>
                ) : organization.listed[0] ? (
                  <>
                    {" "}
                    It already lists{" "}
                    <Link href={organization.listed[0].href}>
                      {organization.listed[0].title}
                    </Link>
                    . Check yours isn’t the same job.
                  </>
                ) : null}
              </>
            ) : null
          }
        >
          <Input
            maxLength={240}
            autoComplete="organization"
            value={draft.employer}
            aria-invalid={problems.employer ? true : undefined}
            onChange={(event) => change({ employer: event.target.value })}
          />
        </Part>
        {draft.employer.trim().length >= 2 && context && !organization ? (
          <Part
            name="website"
            label="Website or Facebook page"
            optional
            problem={problems.website}
            note={
              context.unread
                ? `Its openings aren’t here yet: ${lowerFirst(context.unread.why)}. Post them and people will find them.`
                : "We don’t list this employer yet. This helps us check it."
            }
          >
            <Input
              inputMode="url"
              maxLength={2000}
              autoComplete="url"
              placeholder={context.unread?.website}
              value={draft.website}
              aria-invalid={problems.website ? true : undefined}
              onChange={(event) => change({ website: event.target.value })}
            />
          </Part>
        ) : null}
        <Part
          name="pay"
          label="Pay"
          group
          problem={problems.pay}
          from={read.pay}
          note={
            market ? (
              <>
                {market.postings} local postings for this job state pay.
                Typically {money(market.low, market.period)}
                {market.high > market.low
                  ? ` to ${money(market.high, market.period)}`
                  : ""}{" "}
                {market.period === "hour" ? "an hour" : "a year"}, from{" "}
                {market.employers}{" "}
                {market.employers === 1 ? "employer" : "employers"}.
              </>
            ) : null
          }
        >
          <PayField
            value={draft.pay ?? ""}
            onChange={(pay) => change({ pay })}
          />
          {draft.pay === null || draft.pay.trim() ? null : (
            <FewPeople
              pressed={draft.fewPeople}
              onChange={(fewPeople) => change({ fewPeople, pay: "" })}
            />
          )}
        </Part>
        <Part
          name="location"
          label="Where"
          optional
          problem={problems.location}
          from={read.location}
        >
          <Input
            maxLength={160}
            autoComplete="off"
            placeholder="Buffalo, NY, or Remote"
            value={draft.location}
            onChange={(event) => change({ location: event.target.value })}
          />
        </Part>
        <Part
          name="apply"
          label="How people apply"
          problem={problems.apply}
          from={read.apply}
          note="A link, an email or a phone number. It shows on the job, and applications go straight to you."
        >
          <Input
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={2000}
            autoComplete="off"
            value={draft.apply}
            aria-invalid={problems.apply ? true : undefined}
            onChange={(event) => change({ apply: event.target.value })}
          />
        </Part>
        <Part name="description" label="The job" problem={problems.description}>
          <Textarea
            className={styles["words"]}
            rows={9}
            maxLength={OFFERING_DESCRIPTION_MAX}
            placeholder="What the person will do, the hours, and who you hope applies"
            value={draft.description}
            aria-invalid={problems.description ? true : undefined}
            onChange={(event) => change({ description: event.target.value })}
          />
        </Part>
      </form>
      {error ? (
        <div className={form["alert"]} role="alert">
          {error}
        </div>
      ) : null}
      {user && !user.emailVerified ? (
        <EmailVerificationPrompt
          email={user.email}
          onVerified={() => window.location.reload()}
        />
      ) : ready ? (
        <div ref={door} className={styles["door"]}>
          <div className={form["section"]}>
            <h2>Last step: your email</h2>
            <p>{doorLine(organization, draft.employer.trim())}</p>
          </div>
          <EmailDoorField
            startOpen
            intent={doorIntent<ReturnType<typeof jobPostDoor>>(
              "jobPost",
              ready,
            )}
            returnTo="/employers"
            submitLabel="Email me the link"
            sentNote="Open it on any device to send your job in. We hold it for an hour, then delete it if the link isn’t opened."
          />
        </div>
      ) : (
        <div className={form["foot"]}>
          <p className={form["promise"]}>
            {user
              ? `Posting as ${user.email ?? "you"}.`
              : "Next we ask for your work email."}
          </p>
          <Button type="button" variant="secondary" onClick={onBack}>
            Start over
          </Button>
          <Button
            type="submit"
            form="post-job"
            disabled={!initialized}
            status={working ? "pending" : undefined}
          >
            Post it
          </Button>
        </div>
      )}
    </div>
  );
}

function lowerFirst(text: string): string {
  return `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}

/** What the email decides, said before it is typed. */
function doorLine(
  organization: EmployerContext["organization"],
  employer: string,
): string {
  if (organization?.kept) {
    return `Use the email you’re on ${organization.name}’s team with.`;
  }
  return organization?.domain
    ? `With an email ending in @${organization.domain} it goes live as soon as you open our link. With any other, a person checks first, usually within a day.`
    : `Open the link we send you. A person checks that you’re with ${employer}, usually within a day, then it goes live.`;
}

/** One field: its name, its control, then where its value came from. */
function Part({
  name,
  label,
  optional = false,
  group = false,
  problem,
  from,
  note,
  children,
}: {
  readonly name: keyof Draft;
  readonly label: string;
  readonly optional?: boolean;
  /** Several controls under one name. */
  readonly group?: boolean;
  readonly problem?: string | undefined;
  readonly from?: ReadField | null;
  readonly note?: ReactNode;
  readonly children: ReactNode;
}) {
  const words = (
    <>
      {label}
      {optional ? <span className={form["optional"]}> (optional)</span> : null}
    </>
  );
  const under = (
    <>
      {problem ? (
        <p role="alert" className={form["problem"]}>
          {problem}
        </p>
      ) : null}
      {from && from.quote !== from.value ? (
        <div className={styles["quote"]}>From your posting: “{from.quote}”</div>
      ) : null}
      {note ? <div className={styles["quote"]}>{note}</div> : null}
    </>
  );
  return group ? (
    <div
      className={form["field"]}
      data-part={name}
      role="group"
      aria-label={label}
    >
      <span className={form["label"]}>{words}</span>
      {children}
      {under}
    </div>
  ) : (
    <Field.Root className={form["field"]} data-part={name}>
      <Field.Label className={form["label"]}>{words}</Field.Label>
      {children}
      {under}
    </Field.Root>
  );
}
