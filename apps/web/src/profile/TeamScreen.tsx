"use client";

import { Link } from "next-view-transitions";
import { useCallback, useEffect, useState } from "react";

import { AgentSkillsSection } from "./AgentSkills";
import styles from "./Instrument.module.css";
import { person } from "./modelShared";
import { ConfirmButton, Face, Icon, Key, Move, Standby, useSay } from "./parts";
import { usePublicPage } from "./PublicPageLink";
import { rowMove, teamTitle, yourTeamName } from "./teamName";
import { SpeaksFor, TeamOrganizationWork } from "./TeamOrganization";
import { TeamProducts } from "./TeamProducts";

import { useAuthStore } from "@/stores/authStore";
import { teamClient, type MyTeam, type SharedWork } from "@/teams/client";
import type { AgentRules, TeamView } from "@/teams/contracts";

function plural(count: number, word: string): string {
  return `${count} ${count === 1 ? word : `${word}s`}`;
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
  const me = useAuthStore((state) => state.user?.uid);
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
      <Standby
        status={load.status}
        what="your team"
        onRetry={() => void read()}
      />
    );
  }
  const { view, teams, shared } = load;
  const owner = view.you === "owner";
  return (
    <div className={styles["teamPage"]}>
      <header className={styles["teamHead"]}>
        <div>
          <Title
            name={teamTitle(view.team.name)}
            editable={owner}
            onRename={async (name) => {
              await teamClient.rename(view.team.id, name);
              say({ text: "Renamed." });
              await read();
            }}
          />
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
          {view.organization ? (
            <SpeaksFor organization={view.organization} />
          ) : null}
        </div>
        {teams.length > 1 ? (
          <div
            className={styles["segmented"]}
            role="group"
            aria-label="Your teams"
          >
            {teams.map((team) => (
              <button
                key={team.id}
                type="button"
                aria-pressed={team.id === view.team.id}
                className={styles["segment"]}
                onClick={() => setChosen(team.id)}
              >
                {teamTitle(team.name)}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {/* A team that speaks for an Organization leads with what it has out. */}
      {view.organization ? (
        <TeamOrganizationWork
          teamId={view.team.id}
          organization={view.organization}
        />
      ) : null}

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
              <Face
                person={person(member.name, member.login ?? undefined)}
                size={28}
              />
              <span className={styles["teamName"]}>{member.name}</span>
              <span className={styles["mono"]}>
                {member.role === "owner" ? "owner" : "member"} · {work.length}{" "}
                shared
              </span>
              <span
                className={styles["teamWork"]}
                title={
                  work.map((project) => project.name).join(" · ") ||
                  "No projects shared with the team yet"
                }
              >
                {work.map((project) => project.name).join(" · ") ||
                  "No projects shared with the team yet"}
              </span>
              {rowMove(owner, member.role, member.uid, me) ? (
                <ConfirmButton
                  label={member.uid === me ? "Leave" : "Remove"}
                  confirm={
                    member.uid === me ? "Leave team" : `Remove ${member.name}`
                  }
                  keep="Cancel"
                  onConfirm={() =>
                    void (async () => {
                      try {
                        await teamClient.remove(view.team.id, member.uid);
                        say({
                          text:
                            member.uid === me
                              ? "You left."
                              : `${member.name} is off the team.`,
                        });
                        await read();
                      } catch {
                        say({
                          text:
                            member.uid === me
                              ? "Couldn’t leave the team. You’re still on it."
                              : `Couldn’t remove ${member.name}. They’re still on the team.`,
                          keep: true,
                        });
                      }
                    })()
                  }
                />
              ) : (
                <span />
              )}
            </div>
          );
        })}
        <Invite teamId={view.team.id} />
      </section>

      <TeamProducts />

      <section className={styles["teamGroup"]} aria-labelledby="team-agent">
        <h2 id="team-agent" className={styles["groupLabel"]}>
          Your team’s assistant
        </h2>
        <p className={styles["mono"]}>
          It replies for the team and checks with you before anything new goes
          out.
        </p>
        <Rules
          rules={view.team.agent}
          editable={owner}
          onChange={async (agent) => {
            await teamClient.rules(view.team.id, agent);
            say({ text: "Rules saved." });
            await read();
          }}
        />
        {owner ? null : (
          <p className={styles["mono"]}>Only the owner can change these.</p>
        )}
      </section>

      <AgentSkillsSection teamId={view.team.id} />

      <section className={styles["teamGroup"]} aria-labelledby="team-you">
        <h2 id="team-you" className={styles["groupLabel"]}>
          You
        </h2>
        <div className={styles["teamRow"]}>
          <span className={styles["teamName"]}>Account</span>
          <span className={styles["teamWork"]}>
            Email, password, alerts and connections
          </span>
          <Link href="/app/settings" className={styles["quiet"]}>
            Open
          </Link>
        </div>
        <YourPage />
      </section>
    </div>
  );
}

function StartTeam({ onStarted }: { onStarted: () => void }) {
  const say = useSay();
  const user = useAuthStore((state) => state.user);
  // The name starts from the signed-in person's own, and can be changed.
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? yourTeamName(user?.displayName, user?.email);
  const setName = setTyped;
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
      say({ text: "Couldn’t start the team. Try again.", keep: true });
    } finally {
      setWorking(undefined);
    }
  };
  return (
    <div className={styles["teamPage"]}>
      <h1 className={styles["title"]}>Start a team</h1>
      <p className={styles["statement"]}>
        Your team sees projects set to Team, Link only or Public. Private
        projects stay private.
      </p>
      <div className={styles["teamStart"]}>
        <label className={styles["field"]}>
          <Icon name="plus" size={16} />
          <input
            value={name}
            placeholder="The team’s name"
            aria-label="The team’s name"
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
          Start team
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
      say({ text: "Couldn’t make the invite link. Try again.", keep: true });
    } finally {
      setWorking(undefined);
    }
  };
  return (
    <div className={styles["teamInvite"]}>
      <label className={styles["field"]}>
        <Icon name="link" size={16} weight="regular" />
        <input
          value={label}
          placeholder="Who it’s for (just for you)"
          aria-label="Who the invite is for"
          onChange={(event) => setLabel(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              void make();
            }
          }}
        />
      </label>
      <Move tone="quiet" hint="↵" working={working} onClick={() => void make()}>
        Make an invite link
      </Move>
      {url ? (
        <p className={styles["inviteMade"]} aria-live="polite">
          <span className={styles["mono"]}>{url}</span>
          <Move
            tone="quiet"
            size="small"
            onClick={() =>
              void navigator.clipboard.writeText(url).then(
                () => say({ text: "Copied. It works once, for 14 days." }),
                () =>
                  say({
                    text: "Your browser didn’t allow copying. Select the link and copy it.",
                    keep: true,
                  }),
              )
            }
          >
            Copy link
          </Move>
        </p>
      ) : null}
    </div>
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
        <span className={styles["teamName"]}>Replies</span>
        <span className={styles["teamWork"]}>
          Answers questions using what your projects say
        </span>
        <Toggle
          on={rules.answers}
          disabled={!editable}
          label="Replies on its own"
          onToggle={(on) => void onChange({ answers: on })}
        />
      </div>
      <div className={styles["teamRow"]}>
        <span className={styles["teamName"]}>Applies</span>
        <span
          className={styles["teamWork"]}
          title={
            rules.appliesAt === null
              ? "Never applies for you"
              : `Applies for you when a job is a ${rules.appliesAt} out of 5 match and needs no new answers`
          }
        >
          {rules.appliesAt === null
            ? "Never applies for you"
            : `Applies for you when a job is a ${rules.appliesAt} out of 5 match and needs no new answers`}
        </span>
        <Toggle
          on={rules.appliesAt !== null}
          disabled={!editable}
          label="Applies for jobs on its own"
          onToggle={(on) => void onChange({ appliesAt: on ? 4 : null })}
        />
      </div>
      <AsksFirst
        text={rules.asksFirst}
        editable={editable}
        onSave={(asksFirst) => onChange({ asksFirst })}
      />
    </div>
  );
}

/** What the assistant always checks with a person about: the owner can reword it. */
function AsksFirst({
  text,
  editable,
  onSave,
}: {
  text: string;
  editable: boolean;
  onSave: (text: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const save = async () => {
    const next = draft.trim();
    setEditing(false);
    if (next && next !== text) {
      await onSave(next);
    }
  };
  return (
    <div className={styles["teamRow"]}>
      <span className={styles["teamName"]}>Always asks you about</span>
      {editing ? (
        <label className={styles["field"]}>
          <input
            value={draft}
            aria-label="What it asks you about first"
            maxLength={200}
            // eslint-disable-next-line jsx-a11y/no-autofocus -- the person just asked to change it
            autoFocus
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                void save();
              } else if (event.key === "Escape") {
                event.stopPropagation();
                setEditing(false);
              }
            }}
          />
          <Key>↵</Key>
        </label>
      ) : (
        <span className={styles["teamWork"]} title={text}>
          {text}
        </span>
      )}
      {editable ? (
        <button
          type="button"
          className={styles["quiet"]}
          data-size="small"
          onClick={() => {
            if (editing) {
              void save();
            } else {
              setDraft(text);
              setEditing(true);
            }
          }}
        >
          {editing ? "Save" : "Change"}
        </button>
      ) : (
        <span />
      )}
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

/** The team's name as the page title; the owner can change it. */
function Title({
  name,
  editable,
  onRename,
}: {
  name: string;
  editable: boolean;
  onRename: (name: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  if (!editing) {
    return (
      <div className={styles["teamTitle"]}>
        <h1 className={styles["title"]}>{name}</h1>
        {editable ? (
          <button
            type="button"
            className={styles["quiet"]}
            data-size="small"
            onClick={() => {
              setDraft(name);
              setEditing(true);
            }}
          >
            Rename
          </button>
        ) : null}
      </div>
    );
  }
  const save = async () => {
    if (draft.trim()) {
      await onRename(draft.trim());
    }
    setEditing(false);
  };
  return (
    <div className={styles["teamTitle"]}>
      <label className={styles["field"]}>
        <input
          value={draft}
          aria-label="Team name"
          maxLength={60}
          // eslint-disable-next-line jsx-a11y/no-autofocus -- the person just asked to rename
          autoFocus
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              void save();
            } else if (event.key === "Escape") {
              setEditing(false);
            }
          }}
        />
        <Key>↵</Key>
      </label>
      <button
        type="button"
        className={styles["quiet"]}
        data-size="small"
        onClick={() => setEditing(false)}
      >
        Cancel
      </button>
    </div>
  );
}

/** The way to the owner's public page, or the plain fact that they are off. */
function YourPage() {
  const { open, href } = usePublicPage();
  return (
    <div className={styles["teamRow"]}>
      <span className={styles["teamName"]}>Your page</span>
      <span className={styles["teamWork"]}>
        {open
          ? "What you’ve let the public see"
          : "Public pages are off for now"}
      </span>
      {href ? (
        <Link href={href} className={styles["quiet"]}>
          Open
        </Link>
      ) : (
        <span />
      )}
    </div>
  );
}
