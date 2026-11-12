"use client";

import { Link } from "next-view-transitions";
import { useCallback, useEffect, useState } from "react";

import styles from "./Instrument.module.css";
import { Face, Icon, Key, Move, Standby, useSay } from "./parts";
import type { PersonRef } from "./tableModel";

import { teamClient, type MyTeam, type SharedWork } from "@/teams/client";
import type { AgentRules, TeamView } from "@/teams/contracts";

function plural(count: number, word: string): string {
  return `${count} ${count === 1 ? word : `${word}s`}`;
}

function personOf(name: string, login: string | null): PersonRef {
  const initials = name
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return {
    name,
    initials: initials || "?",
    photo: login ? `https://avatars.githubusercontent.com/${login}` : null,
  };
}

type Load =
  | { status: "loading" | "error" }
  | { status: "none" }
  | {
      status: "ready";
      teams: MyTeam[];
      view: TeamView;
      shared: SharedWork;
    };

/**
 * Team: who's in it, what its agent may do on its own, and what the team can
 * see. The team owns its work; private projects stay with whoever made them.
 */
export function TeamScreen() {
  const say = useSay();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [chosen, setChosen] = useState<string | null>(null);
  const read = useCallback(async () => {
    try {
      const teams = await teamClient.mine();
      const team = teams.find((item) => item.id === chosen) ?? teams[0];
      if (!team) {
        setLoad({ status: "none" });
        return;
      }
      const [view, shared] = await Promise.all([
        teamClient.view(team.id),
        teamClient.shared(team.id),
      ]);
      setLoad({ status: "ready", teams, view, shared });
    } catch {
      setLoad({ status: "error" });
    }
  }, [chosen]);
  useEffect(() => {
    void read();
  }, [read]);

  if (load.status !== "ready") {
    return load.status === "none" ? (
      <StartTeam onStarted={() => void read()} />
    ) : (
      <Standby status={load.status} onRetry={() => void read()} />
    );
  }
  const { view, teams, shared } = load;
  const owner = view.you === "owner";
  return (
    <div className={styles["teamPage"]}>
      <header className={styles["teamHead"]}>
        <div>
          <h1 className={styles["display"]}>{view.team.name}</h1>
          <p className={styles["mono"]}>
            {view.members.length}{" "}
            {view.members.length === 1 ? "person" : "people"} ·{" "}
            {plural(
              shared.reduce((sum, part) => sum + part.projects.length, 0),
              "project",
            )}{" "}
            the team can see · you’re{" "}
            {view.you === "owner" ? "the owner" : "a member"}
          </p>
        </div>
        {teams.length > 1 ? (
          <div
            className={styles["segmented"]}
            role="tablist"
            aria-label="Your teams"
          >
            {teams.map((team) => (
              <button
                key={team.id}
                type="button"
                role="tab"
                aria-selected={team.id === view.team.id}
                className={styles["segment"]}
                onClick={() => setChosen(team.id)}
              >
                {team.name}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      <section className={styles["teamGroup"]} aria-labelledby="team-people">
        <h2 id="team-people" className={styles["groupLabel"]}>
          People <span className={styles["mono"]}>{view.members.length}</span>
        </h2>
        {view.members.map((member) => {
          const work =
            shared.find((part) => part.person.uid === member.uid)?.projects ??
            [];
          return (
            <div key={member.uid} className={styles["teamRow"]}>
              <Face person={personOf(member.name, member.login)} size={28} />
              <span className={styles["teamName"]}>{member.name}</span>
              <span className={styles["mono"]}>
                {member.role === "owner" ? "owner" : "member"} · {work.length}{" "}
                shared
              </span>
              <span className={styles["teamWork"]}>
                {work.map((project) => project.name).join(" · ") ||
                  "nothing shared yet"}
              </span>
              {owner || member.role !== "owner" ? (
                <RemoveButton
                  label={
                    owner && member.role === "owner"
                      ? "Leave"
                      : owner
                        ? "Remove"
                        : "Leave"
                  }
                  hidden={
                    !owner && view.members.length > 0 && member.role === "owner"
                  }
                  onConfirm={async () => {
                    await teamClient.remove(view.team.id, member.uid);
                    say({
                      text: owner
                        ? `${member.name} is off the team.`
                        : "You left.",
                    });
                    await read();
                  }}
                />
              ) : null}
            </div>
          );
        })}
        <Invite teamId={view.team.id} />
      </section>

      <section className={styles["teamGroup"]} aria-labelledby="team-agent">
        <h2 id="team-agent" className={styles["groupLabel"]}>
          The team’s agent
        </h2>
        <p className={styles["mono"]}>
          your own agent does the work, with your api key · nothing leaves
          without these rules
        </p>
        <Rules
          rules={view.team.agent}
          editable={owner}
          onChange={async (agent) => {
            await teamClient.rules(view.team.id, agent);
            say({ text: "The agent's rules changed." });
            await read();
          }}
        />
        {owner ? null : (
          <p className={styles["mono"]}>only the owner can change these</p>
        )}
      </section>

      <section className={styles["teamGroup"]} aria-labelledby="team-you">
        <h2 id="team-you" className={styles["groupLabel"]}>
          You
        </h2>
        <div className={styles["teamRow"]}>
          <span className={styles["teamName"]}>Account</span>
          <span className={styles["teamWork"]}>
            Name, email, notices and deleting your account
          </span>
          <Link href="/app/settings" className={styles["quiet"]}>
            Open
          </Link>
        </div>
      </section>
    </div>
  );
}

function StartTeam({ onStarted }: { onStarted: () => void }) {
  const say = useSay();
  const [name, setName] = useState("");
  const [working, setWorking] = useState<string | undefined>();
  const start = async () => {
    if (!name.trim()) {
      return;
    }
    setWorking("Starting");
    try {
      await teamClient.start(name.trim());
      say({ text: `${name.trim()} started. Invite someone next.` });
      onStarted();
    } catch {
      say({ text: "That didn't go through. Try again." });
    } finally {
      setWorking(undefined);
    }
  };
  return (
    <div className={styles["teamPage"]}>
      <h1 className={styles["display"]}>Start a team</h1>
      <p className={styles["statement"]}>
        A team sees each other’s projects shared at Team or wider, their results
        and calls. Private work stays yours.
      </p>
      <div className={styles["teamStart"]}>
        <label className={styles["field"]}>
          <Icon name="plus" size={16} />
          <input
            value={name}
            placeholder="The team's name"
            aria-label="The team's name"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                void start();
              }
            }}
          />
          <Key>↵</Key>
        </label>
        <Move
          hint="↵"
          working={working}
          disabled={!name.trim()}
          onClick={() => void start()}
        >
          Start it
        </Move>
      </div>
    </div>
  );
}

function Invite({ teamId }: { teamId: string }) {
  const say = useSay();
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [working, setWorking] = useState<string | undefined>();
  const make = async () => {
    setWorking("Making a link");
    try {
      const made = await teamClient.invite(teamId, label.trim());
      setUrl(made);
      try {
        await navigator.clipboard.writeText(made);
        say({
          text: "Link copied. Send it yourself; it works once, for 14 days.",
        });
      } catch {
        say({ text: "Link made. Copy it below." });
      }
    } catch {
      say({ text: "That didn't go through. Try again." });
    } finally {
      setWorking(undefined);
    }
  };
  return (
    <div className={styles["teamInvite"]}>
      <label className={styles["field"]}>
        <Icon name="link" size={16} />
        <input
          value={label}
          placeholder="Who it's for (only you see this)"
          aria-label="Who the invite is for"
          onChange={(event) => setLabel(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              void make();
            }
          }}
        />
      </label>
      <Move hint="↵" working={working} onClick={() => void make()}>
        Make an invite link
      </Move>
      {url ? (
        <p className={styles["mono"]} aria-live="polite">
          {url}
        </p>
      ) : null}
    </div>
  );
}

function RemoveButton({
  label,
  hidden,
  onConfirm,
}: {
  label: string;
  hidden: boolean;
  onConfirm: () => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  if (hidden) {
    return <span />;
  }
  return asking ? (
    <span className={styles["teamConfirm"]}>
      <button
        type="button"
        className={styles["quiet"]}
        data-size="small"
        data-tone="bad"
        onClick={() => void onConfirm()}
      >
        {label}, sure
      </button>
      <button
        type="button"
        className={styles["quiet"]}
        data-size="small"
        onClick={() => setAsking(false)}
      >
        Keep
      </button>
    </span>
  ) : (
    <button
      type="button"
      className={styles["quiet"]}
      data-size="small"
      onClick={() => setAsking(true)}
    >
      {label}
    </button>
  );
}

function Rules({
  rules,
  editable,
  onChange,
}: {
  rules: AgentRules;
  editable: boolean;
  onChange: (agent: Partial<AgentRules>) => Promise<void>;
}) {
  return (
    <div className={styles["teamRules"]}>
      <div className={styles["teamRow"]}>
        <span className={styles["teamName"]}>Answers</span>
        <span className={styles["teamWork"]}>
          On its own, from the projects’ own facts
        </span>
        <Toggle
          on={rules.answers}
          disabled={!editable}
          label="Answers on its own"
          onToggle={(on) => void onChange({ answers: on })}
        />
      </div>
      <div className={styles["teamRow"]}>
        <span className={styles["teamName"]}>Applies</span>
        <span className={styles["teamWork"]}>
          {rules.appliesAt === null
            ? "Never on its own"
            : `When a call fits ${rules.appliesAt} of 5 and asks nothing new`}
        </span>
        <Toggle
          on={rules.appliesAt !== null}
          disabled={!editable}
          label="Applies on its own"
          onToggle={(on) => void onChange({ appliesAt: on ? 4 : null })}
        />
      </div>
      <div className={styles["teamRow"]}>
        <span className={styles["teamName"]}>Asks first</span>
        <span className={styles["teamWork"]}>{rules.asksFirst}</span>
        <span />
      </div>
    </div>
  );
}

function Toggle({
  on,
  disabled,
  label,
  onToggle,
}: {
  on: boolean;
  disabled: boolean;
  label: string;
  onToggle: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      className={styles["switch"]}
      onClick={() => onToggle(!on)}
    >
      <span />
    </button>
  );
}
