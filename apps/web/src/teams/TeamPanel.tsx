"use client";

import { handoffCheckInSchema } from "@buffalo/schema";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { z } from "zod";

import { teamClient, type MyTeam } from "./client";
import { joinTokenIn } from "./contracts";
import styles from "./TeamPanel.module.css";

import { CopyButton } from "@/components/common/CopyButton";
import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { whyFailed } from "@/lib/http/whyFailed";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import {
  authorizedRequest,
  clientRequest,
} from "@/services/http/clientRequest";
import { dayWords } from "@/time/buffaloDate";

/*
 * The Team on Projects (docs/product.md: "Team is a switcher on
 * Projects, not a separate place"). A signed-in person starts a team, turns
 * on its join link, and puts their own projects in it; someone opening the
 * link (`/projects?join=<token>`) says yes here. Every call is the person's
 * own: no agent starts a team or changes who is on one.
 */

const tableSchema = z.object({
  people: z.array(z.object({ uid: z.string(), name: z.string() })),
  rows: z.array(z.object({ project: z.object({ id: z.string() }) })),
});
/** What is open on the team's projects; this lists the next steps in it. */
const openSchema = z.object({
  open: z.array(
    z.object({
      id: z.string(),
      projectName: z.string(),
      ask: z.string(),
      to: z.string(),
      checkIn: handoffCheckInSchema.optional(),
    }),
  ),
});
const tokenSchema = z.object({ token: z.string().nullable() });
const previewSchema = z.object({
  teamId: z.string(),
  name: z.string(),
  on: z.boolean(),
});

type Load<T> =
  | { status: "loading" }
  | { status: "ready"; value: T }
  | { status: "failed"; error: string };

/** What a failed call says; the request helper always rejects with an Error. */
function message(error: Error | null): string {
  return whyFailed(
    error?.message ||
      "Couldn’t reach the team. Check your connection and try again.",
  );
}

const enc = encodeURIComponent;
const JOINED = "buffalo:team-joined";
/** A join link pasted on this page: `?join=` is set, so TeamJoin asks. */
const JOIN_OPENED = "buffalo:team-join-opened";

/** Through sign-in, which sends someone already signed in straight on. */
export function joinAddress(token: string): string {
  const back = `${PROJECTS_PATH}?join=${enc(token)}`;
  return `${window.location.origin}/signin?redirect=${enc(back)}`;
}

/** A join link someone opened: the team it's for, and one yes. */
function JoinAsk({ token, onJoined }: { token: string; onJoined: () => void }) {
  const [preview, setPreview] = useState<Load<z.infer<typeof previewSchema>>>({
    status: "loading",
  });
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    let live = true;
    clientRequest<unknown>(`/api/teams/join?token=${enc(token)}`, {
      cache: "no-store",
    })
      .then((raw) => {
        if (live) {
          setPreview({ status: "ready", value: previewSchema.parse(raw) });
        }
      })
      .catch((error: Error) => {
        if (live) {
          setPreview({ status: "failed", error: message(error) });
        }
      });
    return () => {
      live = false;
    };
  }, [token]);

  const done = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("join");
    window.history.replaceState(null, "", url);
    onJoined();
  };

  if (preview.status === "loading") {
    return (
      <p className={styles["note"]} role="status">
        Opening the invite…
      </p>
    );
  }
  if (preview.status === "failed") {
    return (
      <p className={styles["note"]} role="status">
        {preview.error}
      </p>
    );
  }
  const { name, on } = preview.value;
  return (
    <section className={styles["join"]} aria-labelledby="join-title">
      <h2 id="join-title" className={styles["title"]}>
        {on ? `You’re on ${name}` : `Join ${name}`}
      </h2>
      {on ? (
        <Button size="sm" variant="secondary" onClick={done}>
          Done
        </Button>
      ) : (
        <>
          <p className={styles["lede"]}>
            Its people see the projects put in it, and you choose which of yours
            go in.
          </p>
          <Button
            size="sm"
            disabled={joining}
            status={joining ? "pending" : "idle"}
            onClick={() => {
              setJoining(true);
              clientRequest("/api/teams/join", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ token }),
              })
                .then(done)
                .catch((error: Error) => {
                  setJoining(false);
                  setPreview({ status: "failed", error: message(error) });
                });
            }}
          >
            Join
          </Button>
        </>
      )}
    </section>
  );
}

/** The token in a pasted join or invite address, or the bare token. */
function pastedToken(pasted: string): string | null {
  return joinTokenIn(pasted, window.location.origin);
}

/** No team yet: one name and one button, or a join link someone sent. */
function StartTeam({ onStarted }: { onStarted: () => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");

  // A pasted link opens the same yes as opening it: `?join=` and TeamJoin.
  const open = (event: FormEvent) => {
    event.preventDefault();
    const token = pastedToken(pasted);
    if (!token) {
      setError("That isn’t a join link. Paste the whole link you were sent.");
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set("join", token);
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new Event(JOIN_OPENED));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || busy) {
      return;
    }
    setBusy(true);
    setError(null);
    clientRequest("/api/teams", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    })
      .then(onStarted)
      .catch((caught: Error) => {
        setBusy(false);
        setError(message(caught));
      });
  };

  return (
    <section className={styles["panel"]} aria-labelledby="team-title">
      <h2 id="team-title" className={styles["title"]}>
        Team
      </h2>
      <p className={styles["lede"]}>
        Running projects with other people? Start a team, put your projects in
        it, and send its people the join link.
      </p>
      <form className={styles["form"]} onSubmit={submit}>
        <Input
          name="team"
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-label="Team name"
          placeholder="Team name"
          maxLength={60}
          autoComplete="off"
        />
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          disabled={!name.trim() || busy}
          status={busy ? "pending" : "idle"}
        >
          Start a team
        </Button>
      </form>
      <form className={styles["form"]} onSubmit={open}>
        <Input
          name="join"
          value={pasted}
          onChange={(event) => setPasted(event.target.value)}
          aria-label="Join link"
          placeholder="Have a join link? Paste it"
          maxLength={500}
          autoComplete="off"
        />
        <Button
          type="submit"
          size="sm"
          variant="ghost"
          disabled={!pasted.trim()}
        >
          Open link
        </Button>
      </form>
      {error ? (
        <p className={styles["note"]} role="status">
          {error}
        </p>
      ) : null}
    </section>
  );
}

/**
 * What the team's people took on at check-ins and haven't finished, oldest
 * first: who, what, on which project, by when. Never a count of anyone.
 */
function OpenSteps({ base }: { base: string }) {
  const [read, setRead] = useState<Load<z.infer<typeof openSchema>["open"]>>({
    status: "loading",
  });

  useEffect(() => {
    let live = true;
    clientRequest<unknown>(`${base}/changes`, { cache: "no-store" })
      .then((raw) => {
        if (live) {
          setRead({ status: "ready", value: openSchema.parse(raw).open });
        }
      })
      .catch((error: Error) => {
        if (live) {
          setRead({ status: "failed", error: message(error) });
        }
      });
    return () => {
      live = false;
    };
  }, [base]);

  if (read.status === "failed") {
    return (
      <p className={styles["note"]} role="status">
        Next steps didn’t load. {read.error}
      </p>
    );
  }
  const steps = (read.status === "ready" ? read.value : [])
    .flatMap(({ checkIn, ...step }) =>
      checkIn?.accepted ? [{ ...step, checkIn }] : [],
    )
    .sort((a, b) => a.checkIn.on.localeCompare(b.checkIn.on));
  if (!steps.length) {
    return null;
  }
  return (
    <div className={styles["steps"]}>
      <h3 id="team-steps" className={styles["stepsTitle"]}>
        Next steps still open
      </h3>
      <ul className={styles["projects"]} aria-labelledby="team-steps">
        {steps.map((step) => (
          <li key={step.id} className={styles["step"]}>
            <Link href={`/h/${step.id}`}>{step.ask}</Link>
            <span className={styles["note"]}>
              {[
                step.to,
                step.projectName,
                `said ${dayWords(step.checkIn.on)}`,
                step.checkIn.by ? `by ${dayWords(step.checkIn.by)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One team: its people, which of your projects are in it, and its join link. */
function TeamBody({
  team,
  projects,
}: {
  team: MyTeam;
  projects: readonly { id: string; name: string }[];
}) {
  const [table, setTable] = useState<Load<z.infer<typeof tableSchema>>>({
    status: "loading",
  });
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A switch flips the moment it's pressed; the table read settles it.
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const owner = team.role === "owner";
  const base = `/api/teams/${enc(team.id)}`;

  const read = useCallback(async () => {
    try {
      const raw = await clientRequest<unknown>(base, { cache: "no-store" });
      setTable({ status: "ready", value: tableSchema.parse(raw) });
    } catch (caught) {
      setTable({
        status: "failed",
        error: message(caught instanceof Error ? caught : null),
      });
    }
  }, [base]);

  useEffect(() => {
    void read();
    if (owner) {
      clientRequest<unknown>(`${base}/join-link`, { cache: "no-store" })
        .then((raw) => setLink(tokenSchema.parse(raw).token))
        .catch(() => setLink(null));
    }
  }, [base, owner, read]);

  const act = (key: string, run: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    run()
      .catch((caught: Error) => setError(message(caught)))
      .finally(() => setBusy(null));
  };

  const setInTeam = (projectId: string, inTeam: boolean) => {
    setFlipped((now) => ({ ...now, [projectId]: inTeam }));
    act(projectId, async () => {
      try {
        await clientRequest(`${base}/projects/${enc(projectId)}`, {
          method: inTeam ? "PUT" : "DELETE",
        });
        await read();
      } finally {
        setFlipped(({ [projectId]: _settled, ...rest }) => rest);
      }
    });
  };

  const turnLink = (on: boolean) =>
    act("link", async () => {
      const raw = await clientRequest<unknown>(`${base}/join-link`, {
        method: on ? "PUT" : "DELETE",
      });
      setLink(tokenSchema.parse(raw).token);
    });

  const inTeam = new Set(
    table.status === "ready"
      ? table.value.rows.map((row) => row.project.id)
      : [],
  );
  const people = table.status === "ready" ? table.value.people : [];

  return (
    <section className={styles["panel"]} aria-labelledby="team-title">
      <div className={styles["head"]}>
        <h2 id="team-title" className={styles["title"]}>
          {team.name}
        </h2>
        {people.length ? (
          <p className={styles["note"]}>
            {people.map((person) => person.name).join(", ")}
          </p>
        ) : null}
      </div>
      {table.status === "failed" ? (
        <p className={styles["note"]} role="status">
          {table.error}{" "}
          <Button variant="link" size="xs" onClick={() => void read()}>
            Try again
          </Button>
        </p>
      ) : null}
      <OpenSteps base={base} />
      {projects.length ? (
        <ul
          className={styles["projects"]}
          aria-label={`Your projects in ${team.name}`}
        >
          {projects.map((project) => (
            <li key={project.id} className={styles["project"]}>
              <span>{project.name}</span>
              <Switch
                label={`${project.name} in ${team.name}`}
                checked={flipped[project.id] ?? inTeam.has(project.id)}
                disabled={table.status !== "ready" || busy === project.id}
                onChange={(next) => setInTeam(project.id, next)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles["note"]}>
          {inTeam.size
            ? "Its projects are on your Projects. Start one of your own to put it in here."
            : "Start a project, then put it in the team here."}
        </p>
      )}
      {owner ? (
        <div className={styles["link"]}>
          {link ? (
            <>
              <p className={styles["address"]}>{joinAddress(link)}</p>
              <CopyButton
                text={joinAddress(link)}
                label="Copy join link"
                size="sm"
                variant="secondary"
              />
              <Button
                size="sm"
                variant="ghost"
                disabled={busy === "link"}
                onClick={() => turnLink(false)}
              >
                Turn off
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy === "link"}
              status={busy === "link" ? "pending" : "idle"}
              onClick={() => turnLink(true)}
            >
              Make a join link
            </Button>
          )}
        </div>
      ) : null}
      {team.results && inTeam.size ? (
        <p className={styles["note"]}>
          <Button
            size="xs"
            variant="link"
            disabled={busy === "results"}
            onClick={() => act("results", () => download(`${base}/results`))}
          >
            Download results
          </Button>{" "}
          Who each project asked, and what came back.
        </p>
      ) : null}
      {error ? (
        <p className={styles["note"]} role="status">
          {error}
        </p>
      ) : null}
    </section>
  );
}

/** Saves the file: a plain link would ask for it without the sign-in it needs. */
async function download(address: string): Promise<void> {
  const response = await authorizedRequest(address, { cache: "no-store" });
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = "team-results.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function joinTokenNow(): string | null {
  return new URL(window.location.href).searchParams.get("join");
}

/** The yes to a join link, at the top of Projects, so it is the first thing read. */
export function TeamJoin() {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const read = () => setToken(joinTokenNow());
    read();
    window.addEventListener(JOIN_OPENED, read);
    return () => window.removeEventListener(JOIN_OPENED, read);
  }, []);

  if (!token) {
    return null;
  }
  return (
    <JoinAsk
      token={token}
      onJoined={() => {
        setToken(null);
        window.dispatchEvent(new Event(JOINED));
      }}
    />
  );
}

/** The team `/projects?team=<id>` names: the link buffalo.team gives an agent. */
export function teamInAddress(): string | null {
  return typeof window === "undefined"
    ? null
    : new URLSearchParams(window.location.search).get("team");
}

/** The Team section under your projects. */
export function TeamPanel({
  projects,
}: {
  projects: readonly { id: string; name: string }[];
}) {
  const [teams, setTeams] = useState<Load<MyTeam[]>>({ status: "loading" });
  const [chosen, setChosen] = useState<string | null>(teamInAddress);
  const [joining, setJoining] = useState(false);

  const load = useCallback(() => {
    setJoining(joinTokenNow() !== null);
    teamClient
      .mine()
      .then((value) => setTeams({ status: "ready", value }))
      .catch((error: Error) =>
        setTeams({ status: "failed", error: message(error) }),
      );
  }, []);

  useEffect(() => {
    load();
    const opened = () => setJoining(joinTokenNow() !== null);
    window.addEventListener(JOINED, load);
    window.addEventListener(JOIN_OPENED, opened);
    return () => {
      window.removeEventListener(JOINED, load);
      window.removeEventListener(JOIN_OPENED, opened);
    };
  }, [load]);

  const own = teams.status === "ready" ? teams.value : [];
  const team = own.find((item) => item.id === chosen) ?? own[0];

  // The section sits below the projects, so a link to a team goes down to it.
  const panel = useRef<HTMLDivElement>(null);
  const linked = team !== undefined && team.id === teamInAddress();
  useEffect(() => {
    if (linked) {
      panel.current?.scrollIntoView({ block: "center" });
    }
  }, [linked]);

  return (
    <div ref={panel} className={styles["team"]}>
      {teams.status === "failed" ? (
        <p className={styles["note"]} role="status">
          {teams.error}{" "}
          <Button variant="link" size="xs" onClick={load}>
            Try again
          </Button>
        </p>
      ) : null}
      {teams.status === "ready" && !team && !joining ? (
        <StartTeam onStarted={load} />
      ) : null}
      {own.length > 1 ? (
        <div className={styles["switch"]} role="group" aria-label="Team">
          {own.map((item) => (
            <Button
              key={item.id}
              size="xs"
              variant={item.id === team?.id ? "secondary" : "ghost"}
              aria-pressed={item.id === team?.id}
              onClick={() => setChosen(item.id)}
            >
              {item.name}
            </Button>
          ))}
        </div>
      ) : null}
      {team ? <TeamBody key={team.id} team={team} projects={projects} /> : null}
    </div>
  );
}
