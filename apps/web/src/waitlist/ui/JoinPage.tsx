"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { waitlistClient } from "../client";
import {
  BETA_CODE_MAX,
  betaAdmissionResponseSchema,
  type JoinSource,
  type MakingInput,
  type MyWaitlistView,
} from "../contracts";

import local from "./JoinPage.module.css";
import { MakingAnswer } from "./MakingAnswer";
import { problemFrom } from "./MakingSheet";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import { Link } from "@/components/common/Link";
import { FormPage } from "@/components/patterns/FormPage";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Input } from "@/components/ui/Input";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { authReturnPath } from "@/lib/authReturnPath";
import { clientRequest } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import styles from "@/profile/Instrument.module.css";
import { useAuthStore } from "@/stores/authStore";

/** Everything the page asks the server. Tests pass their own. */
export interface JoinApi {
  /** Whether this account is already let in (by the waitlist or a list). */
  admitted(): Promise<boolean>;
  mine(): Promise<MyWaitlistView | null>;
  join(source: JoinSource): Promise<MyWaitlistView | null>;
  saveMaking(input: MakingInput): Promise<MyWaitlistView | null>;
  leave(): Promise<void>;
  /** Get in now with a room code. Throws with what to say when it doesn't work. */
  redeem(code: string, source: JoinSource): Promise<MyWaitlistView | null>;
  /** The real number waiting, or null when the API won't say. */
  count(): Promise<number | null>;
}

export const liveJoinApi: JoinApi = {
  async admitted() {
    const parsed = betaAdmissionResponseSchema.safeParse(
      await clientRequest<unknown>("/api/account/beta", { cache: "no-store" }),
    );
    return parsed.success && parsed.data.admitted;
  },
  mine: () => waitlistClient.mine(),
  join: (source) => waitlistClient.join(source),
  saveMaking: (input) => waitlistClient.saveMaking(input),
  leave: () => waitlistClient.leave(),
  redeem: (code, source) => waitlistClient.redeem(code, source),
  count: () => waitlistClient.count(),
};

/** Who is looking at the page, as far as signing in goes. */
export type JoinAccount =
  | { kind: "checking" }
  | { kind: "signed-out" }
  | { kind: "unverified"; email: string | null }
  | { kind: "signed-in"; email: string | null };

type Standing =
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  | { kind: "admitted" }
  | { kind: "line"; entry: MyWaitlistView | null };

/** The launch film, with the captions it plays with. */
export interface JoinFilm {
  readonly src: string;
  /** A WebVTT file of what is said. */
  readonly captions: string;
}

const WHOLE = new Intl.NumberFormat("en-US");

const WHAT_YOU_GET =
  "Your projects in one place: what’s live, what broke, what shipped this week. One link a program, employer or customer can trust, every line showing where it came from. An ask on a project when you need a hand.";
const WHILE_YOU_WAIT = "Jobs and events stay open to you while you wait.";

/** The public page a launch film sends people to: what it is, and the way in. */
export function JoinPage({
  film,
  open = false,
}: {
  film: JoinFilm | null;
  /** Whether the beta is open to everyone (PROFILES_BETA_OPEN), read on the server. */
  open?: boolean;
}) {
  const user = useAuthStore((store) => store.user);
  const initialized = useAuthStore((store) => store.initialized);
  const loading = useAuthStore((store) => store.loading);
  const initialize = useAuthStore((store) => store.initialize);
  const [source, setSource] = useState<JoinSource>("direct");
  const [code, setCode] = useState("");
  const [returnTo, setReturnTo] = useState<string | null>(null);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSource(joinSourceFrom(params));
    setCode(params.get("code") ?? "");
    setReturnTo(authReturnPath(params.get("redirect")));
  }, []);

  const account: JoinAccount =
    !initialized || loading
      ? { kind: "checking" }
      : !user
        ? { kind: "signed-out" }
        : user.emailVerified
          ? { kind: "signed-in", email: user.email }
          : { kind: "unverified", email: user.email };

  return (
    <JoinScreen
      account={account}
      source={source}
      code={code}
      returnTo={returnTo}
      film={film}
      open={open}
      api={liveJoinApi}
    />
  );
}

/**
 * Where a person arriving here came from, read from `?from=`: the launch film
 * (`film`), someone's shared link (`share`), or anything else, which counts as
 * coming straight to the site.
 */
export function joinSourceFrom(search: string | URLSearchParams): JoinSource {
  const from = new URLSearchParams(search).get("from");
  return from === "film" ? "film" : from === "share" ? "shared-link" : "direct";
}

/** The page itself, given who is looking and how to reach the server. */
export function JoinScreen({
  account,
  source,
  code = "",
  returnTo = null,
  film,
  open = false,
  api,
}: {
  account: JoinAccount;
  source: JoinSource;
  /** A room code from `?code=`, so a QR code in the room fills it in. */
  code?: string;
  /** Where the person was going (`?redirect=`), checked to stay on this site. */
  returnTo?: string | null;
  film: JoinFilm | null;
  /** Open to everyone: no line, no codes, no count of people waiting. */
  open?: boolean;
  api: JoinApi;
}) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      return;
    }
    let active = true;
    api
      .count()
      .then((value) => {
        if (active) {
          setCount(value);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [api, open]);

  return (
    <FormPage align="top">
      <div className={cn(styles["screen"], local["page"])} data-instrument="">
        <div className={local["grid"]}>
          <div className={local["lead"]}>
            <p className={local["mark"]}>Builders beta</p>
            <h1 className={local["title"]}>
              What you’re making, kept true in one place.
            </h1>
            <p className={local["what"]}>
              Buffalo Projects keeps the record of what you’re making: where it
              stands, read from what you already use and checked every night,
              and what you need. Private until you publish it.
            </p>
            {film ? (
              <figure className={local["film"]}>
                <video
                  className={local["video"]}
                  src={film.src}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label="The Buffalo Projects film"
                >
                  <track
                    kind="captions"
                    src={film.captions}
                    srcLang="en"
                    label="English"
                    default
                  />
                </video>
              </figure>
            ) : null}
            <div className={local["step"]}>
              <Step
                key={code}
                account={account}
                source={source}
                code={code}
                returnTo={returnTo}
                open={open}
                api={api}
              />
            </div>
            <div className={local["notes"]}>
              <p className={local["firstTime"]}>
                {open
                  ? "Haven’t made anything yet? Start anyway. An idea counts."
                  : "Haven’t made anything yet? Join anyway. An idea counts."}
              </p>
              <p className={local["status"]}>It’s free and in beta.</p>
              {!open && count !== null ? (
                <p className={local["count"]} data-testid="waitlist-count">
                  <span className={local["figure"]}>{WHOLE.format(count)}</span>{" "}
                  {count === 1 ? "person is" : "people are"} waiting.
                </p>
              ) : null}
            </div>
          </div>
          <section className={local["answers"]} aria-label="Before you join">
            <Answer title="What you get">
              {open ? WHAT_YOU_GET : `${WHAT_YOU_GET} ${WHILE_YOU_WAIT}`}
            </Answer>
            <Answer title="When you get in">
              {open
                ? "Right away. Open the link we email you and your projects are ready."
                : "Right away with a code from one of our events. Otherwise we let people in by hand, a few at a time, and people who signed up earlier go first."}
            </Answer>
            <Answer title="What it costs">Nothing. It’s free.</Answer>
          </section>
        </div>
      </div>
    </FormPage>
  );
}

function Answer({ title, children }: { title: string; children: string }) {
  return (
    <div className={local["answer"]}>
      <h2 className={local["answerTitle"]}>{title}</h2>
      <p className={local["answerWords"]}>{children}</p>
    </div>
  );
}

/** The one thing to do here, for whoever is looking. */
function Step({
  account,
  source,
  code: given,
  returnTo,
  open,
  api,
}: {
  account: JoinAccount;
  source: JoinSource;
  code: string;
  returnTo: string | null;
  open: boolean;
  api: JoinApi;
}) {
  const [standing, setStanding] = useState<Standing>({ kind: "loading" });
  const [code, setCode] = useState(given);
  const signedIn = account.kind === "signed-in";

  const load = useCallback(async () => {
    setStanding({ kind: "loading" });
    try {
      const [admitted, entry] = await Promise.all([api.admitted(), api.mine()]);
      setStanding(
        admitted || entry?.status === "admitted"
          ? { kind: "admitted" }
          : { kind: "line", entry },
      );
    } catch (error) {
      setStanding({
        kind: "failed",
        message: problemFrom(error instanceof Error ? error : null),
      });
    }
  }, [api]);

  useEffect(() => {
    if (signedIn) {
      void load();
    }
  }, [signedIn, load]);

  if (account.kind === "checking") {
    return <Holding />;
  }
  if (account.kind === "signed-out" && open) {
    return (
      <div className={local["signIn"]}>
        <EmailDoorField
          className={local["door"]}
          startOpen
          {...(returnTo ? { returnTo } : {})}
          actionLabel="Get started"
          submitLabel="Get started"
          intent={{ kind: "account", payload: null }}
          sentNote="Open the link in that email and you’re in. There’s nothing else to fill in."
        />
      </div>
    );
  }
  if (account.kind === "signed-out") {
    const typed = code.trim();
    // A code the link carried comes first; otherwise it waits under the field.
    const codeField = (
      <CodeField value={code} onChange={setCode} startOpen={given !== ""} />
    );
    return (
      <div className={local["signIn"]}>
        {given ? codeField : null}
        <EmailDoorField
          className={local["door"]}
          startOpen
          {...(returnTo ? { returnTo } : {})}
          actionLabel={typed ? "Get in" : "Join the waitlist"}
          submitLabel={typed ? "Get in" : "Join the waitlist"}
          intent={{
            kind: "waitlist",
            payload: typed ? { source, code: typed } : { source },
          }}
          sentNote={
            typed
              ? "Open the link in that email and you’re in. There’s nothing else to fill in."
              : "Open the link in that email and you’re on the list. There’s nothing else to fill in."
          }
        />
        {given ? null : codeField}
      </div>
    );
  }
  if (account.kind === "unverified") {
    return (
      <div className={local["verify"]}>
        <p className={local["statement"]}>
          {open
            ? "Confirm your email, then you’re in."
            : "Confirm your email, then you can join."}
        </p>
        <EmailVerificationPrompt
          email={account.email}
          onVerified={() => window.location.reload()}
        />
      </div>
    );
  }

  switch (standing.kind) {
    case "loading":
      return <Holding />;
    case "failed":
      return (
        <div className={local["state"]} role="alert">
          <p className={local["statement"]}>Couldn’t check your place.</p>
          <p className={local["muted"]}>{standing.message}</p>
          <div className={local["moves"]}>
            <Button variant="move" onClick={() => void load()}>
              Try again
            </Button>
          </div>
        </div>
      );
    case "admitted":
      return (
        <div className={local["state"]}>
          <p className={local["statement"]}>You’re in.</p>
          <p className={local["muted"]}>
            Your projects are ready. Add what you’re making; it stays private
            until you publish it.
          </p>
          <div className={local["moves"]}>
            <Link href={returnTo ?? "/app"} className={styles["primary"]}>
              {returnTo ? "Carry on" : "Open your projects"}
            </Link>
          </div>
        </div>
      );
    case "line":
      return (
        <div className={local["line"]}>
          {standing.entry?.status === "waiting" ? (
            <Waiting
              entry={standing.entry}
              api={api}
              onChange={(entry) => setStanding({ kind: "line", entry })}
            />
          ) : (
            <NotYet
              left={standing.entry?.status === "removed"}
              email={account.email}
              source={source}
              api={api}
              onJoined={(entry) => setStanding({ kind: "line", entry })}
            />
          )}
          <Redeem
            code={code}
            onCode={setCode}
            startOpen={given !== ""}
            source={source}
            api={api}
            onIn={() => setStanding({ kind: "admitted" })}
          />
        </div>
      );
  }
}

/**
 * The room code, folded behind "Have a code?" until someone has one. Opens
 * on its own when the link already carried it.
 */
function CodeField({
  value,
  onChange,
  startOpen,
  children,
}: {
  value: string;
  onChange: (code: string) => void;
  startOpen: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  if (!open) {
    return (
      <Button
        variant="surface"
        size="content"
        className={local["haveCode"]}
        onClick={() => setOpen(true)}
      >
        Have a code?
      </Button>
    );
  }
  return (
    <div className={local["code"]}>
      <label className={local["codeLabel"]} htmlFor="room-code">
        Code
      </label>
      <div className={local["codeRow"]}>
        <Input
          id="room-code"
          variant="surface"
          className={local["codeInput"]}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={BETA_CODE_MAX}
          placeholder="From the event"
          autoFocus={!startOpen}
        />
        {children}
      </div>
    </div>
  );
}

/** Signed in and not let in yet: a room code gets them in now. */
function Redeem({
  code,
  onCode,
  startOpen,
  source,
  api,
  onIn,
}: {
  code: string;
  onCode: (code: string) => void;
  startOpen: boolean;
  source: JoinSource;
  api: JoinApi;
  onIn: () => void;
}) {
  const [working, setWorking] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);
  const typed = code.trim();

  async function redeem() {
    setWorking("Checking");
    setProblem(null);
    try {
      await api.redeem(typed, source);
      onIn();
    } catch (error) {
      setProblem(problemFrom(error instanceof Error ? error : null));
      setWorking(undefined);
    }
  }

  return (
    <form
      className={local["redeem"]}
      onSubmit={(event) => {
        event.preventDefault();
        if (typed && !working) {
          void redeem();
        }
      }}
    >
      <CodeField
        value={code}
        onChange={(next) => {
          onCode(next);
          setProblem(null);
        }}
        startOpen={startOpen}
      >
        <Button
          type="submit"
          variant="move"
          working={working}
          disabled={!typed}
        >
          Get in
        </Button>
      </CodeField>
      {problem ? (
        <p className={local["problem"]} role="alert">
          {problem}
        </p>
      ) : null}
    </form>
  );
}

/** Room for the step while it is read, so nothing below moves. */
function Holding() {
  return (
    <div className={local["holding"]} role="status" aria-busy="true">
      <span className={local["hidden"]}>Checking your place</span>
    </div>
  );
}

/** Signed in, not in the line: one press joins. */
function NotYet({
  left,
  email,
  source,
  api,
  onJoined,
}: {
  left: boolean;
  email: string | null;
  source: JoinSource;
  api: JoinApi;
  onJoined: (entry: MyWaitlistView | null) => void;
}) {
  const [working, setWorking] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);

  async function join() {
    setWorking("Joining");
    setProblem(null);
    try {
      onJoined(await api.join(source));
    } catch (error) {
      setProblem(problemFrom(error instanceof Error ? error : null));
      setWorking(undefined);
    }
  }

  return (
    <div className={local["state"]}>
      <p className={local["muted"]}>
        {left
          ? "You took yourself off the list. You can join again any time."
          : email
            ? `You’re signed in as ${email}.`
            : "You’re signed in."}
      </p>
      <div className={local["moves"]}>
        <Button variant="move" working={working} onClick={() => void join()}>
          Join the waitlist
        </Button>
      </div>
      {problem ? (
        <p className={local["problem"]} role="alert">
          {problem}
        </p>
      ) : null}
    </div>
  );
}

/** In the line: the place, the one question, the profile, and a way out. */
function Waiting({
  entry,
  api,
  onChange,
}: {
  entry: MyWaitlistView;
  api: JoinApi;
  onChange: (entry: MyWaitlistView | null) => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function leave() {
    setLeaving(true);
    setProblem(null);
    try {
      await api.leave();
      onChange(await api.mine());
    } catch (error) {
      setProblem(problemFrom(error instanceof Error ? error : null));
      setLeaving(false);
    }
  }

  return (
    <div className={local["waiting"]}>
      <div className={local["onList"]}>
        <p className={local["statement"]} role="status">
          You’re on the list.
        </p>
        {entry.place !== null ? (
          <p className={local["place"]}>
            <span className={local["placeFigure"]}>
              {WHOLE.format(entry.place)}
            </span>
            <span className={local["placeWords"]}>
              {entry.place === 1
                ? "You’re next in line. Only you can see this."
                : "Your place in line. Only you can see this."}
            </span>
          </p>
        ) : null}
      </div>
      <MakingAnswer
        entry={entry}
        save={(input) => api.saveMaking(input)}
        onSaved={onChange}
      />
      <div className={local["moves"]}>
        <Link href="/jobs" className={styles["quiet"]}>
          Browse jobs
        </Link>
        <ConfirmButton
          label="Take me off the list"
          confirm="Take me off"
          keep="Stay on the list"
          size="regular"
          busy={leaving}
          onConfirm={() => void leave()}
        />
      </div>
      {problem ? (
        <p className={local["problem"]} role="alert">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
