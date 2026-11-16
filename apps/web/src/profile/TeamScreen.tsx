"use client";

import { Link } from "next-view-transitions";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { AgentSkillsSection } from "./AgentSkills";
import styles from "./Instrument.module.css";
import { person } from "./modelShared";
import {
  ConfirmButton,
  Face,
  Icon,
  Move,
  Standby,
  Thumb,
  useSay,
} from "./parts";
import { usePublicPage } from "./PublicPageLink";
import { sheet } from "./Sheet";
import type { TableModel } from "./tableModel";
import { rowMove, teamTitle, yourTeamName } from "./teamName";
import { SpeaksFor, TeamOrganizationWork } from "./TeamOrganization";
import { TeamProducts } from "./TeamProducts";
import own from "./TeamScreen.module.css";
import { AsksFirstSheet, InviteSheet, RenameSheet } from "./TeamSheets";
import { TeamWeek } from "./TeamWeek";
import { fewNames } from "./teamWeekModel";
import { useProfile } from "./useProfile";

import { Input } from "@/components/ui/Input";
import { useAuthStore } from "@/stores/authStore";
import { teamClient, type MyTeam, type SharedWork } from "@/teams/client";
import type { AgentRules, TeamView } from "@/teams/contracts";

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
          <TeamAbout owner={owner} />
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

      <TeamWeek />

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
        <Invite teamId={view.team.id} />
        <div className={own["rows"]}>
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
                  {member.role === "owner" ? "owner" : "member"}
                </span>
                <span
                  className={`${styles["teamWork"]} ${own["work"]}`}
                  title={work.map((project) => project.name).join(", ")}
                >
                  {fewNames(work.map((project) => project.name))}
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
        </div>
      </section>

      <TeamProducts />

      <section className={styles["teamGroup"]} aria-labelledby="team-agent">
        <h2 id="team-agent" className={styles["groupLabel"]}>
          Your team’s assistant
        </h2>
        <p className={styles["mono"]}>
          It answers for the team and checks with a person before anything new
          goes out.
        </p>
        <Rules
          rules={view.team.agent}
          editable={owner}
          onChange={async (agent) => {
            await teamClient.rules(view.team.id, agent);
            say({ text: "Saved." });
            await read();
          }}
        />
        {owner ? null : (
          <p className={styles["mono"]}>Only the owner can change these.</p>
        )}
        <p className={own["record"]}>
          No answers or applications on record yet.
        </p>
      </section>

      <AgentSkillsSection teamId={view.team.id} />
    </div>
  );
}

function StartTeam({ onStarted }: { onStarted: () => void }) {
  const say = useSay();
  const user = useAuthStore((state) => state.user);
  const profile = useProfile();
  // The name starts from the signed-in person's own, and can be changed.
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? yourTeamName(user?.displayName, user?.email);
  const [working, setWorking] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const start = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setProblem("Give the team a name first.");
      field.current?.focus();
      return;
    }
    setWorking("Starting");
    try {
      await teamClient.start(name.trim());
      say({ text: `${name.trim()} started. Invite someone next.` });
      onStarted();
    } catch {
      setProblem("Couldn’t start the team. Try again.");
    } finally {
      setWorking(undefined);
    }
  };
  return (
    <div className={own["start"]}>
      <div className={own["startAsk"]}>
        <h1 className={styles["title"]}>Start a team</h1>
        <p className={own["startLine"]}>
          Bring in the people you work with. They see what you let the team see,
          and you see theirs.
        </p>
        <form
          className={own["startForm"]}
          noValidate
          onSubmit={(event) => void start(event)}
        >
          <label className={own["startLabel"]} htmlFor="team-start-name">
            The team’s name
          </label>
          <Input
            variant="surface"
            ref={field}
            id="team-start-name"
            className={`${sheet["text"]} ${own["startField"]}`}
            aria-invalid={Boolean(problem)}
            aria-describedby={problem ? "team-start-problem" : undefined}
            maxLength={60}
            autoComplete="off"
            placeholder="Like Elmwood Candle Co"
            value={name}
            onChange={(event) => {
              setTyped(event.target.value);
              setProblem(null);
            }}
          />
          {problem ? (
            <p id="team-start-problem" className={own["problem"]}>
              {problem}
            </p>
          ) : null}
          <Move type="submit" working={working}>
            Start the team
          </Move>
        </form>
      </div>
      <TeamPreview
        name={name.trim() || "Your team"}
        model={profile.status === "ready" ? profile.model : null}
      />
    </div>
  );
}

const PREVIEW_ROWS = 4;

/**
 * The picture of what a team gets: their own team page as it would read the
 * moment it starts, with their own projects and who would see each.
 */
function TeamPreview({
  name,
  model,
}: {
  name: string;
  model: TableModel | null;
}) {
  const projects =
    model?.rows.filter((row) => row.projectId && !row.owner) ?? [];
  const shown = projects.slice(0, PREVIEW_ROWS);
  return (
    <figure
      className={own["preview"]}
      aria-label="Your team page, once it starts"
    >
      <figcaption className={own["previewCaption"]}>
        Your team page, once it starts
      </figcaption>
      <p className={own["previewName"]}>{name}</p>
      <div className={own["previewGroup"]}>
        <span className={own["previewLabel"]}>People</span>
        {model ? (
          <span className={own["previewRow"]}>
            <Face person={model.you} size={28} />
            <b>{model.you.name}</b>
            <span>owner</span>
          </span>
        ) : null}
        <span className={own["previewRow"]} data-slot="">
          <span className={own["previewSlot"]}>
            <Icon name="plus" size={14} />
          </span>
          <b>Whoever you invite</b>
          <span>member</span>
        </span>
      </div>
      <div className={own["previewGroup"]}>
        <span className={own["previewLabel"]}>What the team sees</span>
        {shown.length > 0 ? (
          shown.map((row) => (
            <span key={row.id} className={own["previewRow"]}>
              <Thumb name={row.name} picture={row.picture} mark={row.icon} />
              <b>{row.name}</b>
              <span
                data-shared={row.sharing.level !== "private" ? "" : undefined}
              >
                {row.sharing.level === "private" ? "Only you" : "Team sees it"}
              </span>
            </span>
          ))
        ) : (
          <span className={own["previewEmpty"]}>
            What you make and share with the team shows here, for everyone on
            it.
          </span>
        )}
        {projects.length > shown.length ? (
          <span className={own["previewEmpty"]}>
            and {projects.length - shown.length} more
          </span>
        ) : null}
      </div>
    </figure>
  );
}

/** The People head's way to invite: a sheet that makes a link to send. */
function Invite({ teamId }: { teamId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className={own["add"]}>
        <Move tone="quiet" size="small" onClick={() => setOpen(true)}>
          Invite someone
        </Move>
      </span>
      {open ? (
        <InviteSheet teamId={teamId} onClose={() => setOpen(false)} />
      ) : null}
    </>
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
  const say = useSay();
  const change = (agent: Partial<AgentRules>) =>
    void onChange(agent).catch(() =>
      say({ text: "Couldn’t save that. Try again.", keep: true }),
    );
  const applies =
    rules.appliesAt === null
      ? "Never sends a job application for you"
      : `Sends a job application for you when a job fits well (${rules.appliesAt} of 5) and asks nothing new`;
  return (
    <div className={`${styles["teamRules"]} ${own["rules"]}`}>
      <div className={styles["teamRow"]}>
        <span className={styles["teamName"]}>Answers questions</span>
        <span className={styles["teamWork"]}>
          Replies using what the team’s projects already say
        </span>
        <Toggle
          on={rules.answers}
          editable={editable}
          label="Answers questions on its own"
          onToggle={(on) => change({ answers: on })}
        />
      </div>
      <div className={styles["teamRow"]}>
        <span className={styles["teamName"]}>Applies to jobs</span>
        <span className={styles["teamWork"]}>{applies}</span>
        <Toggle
          on={rules.appliesAt !== null}
          editable={editable}
          label="Applies to jobs on its own"
          onToggle={(on) => change({ appliesAt: on ? 4 : null })}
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

/** What the assistant always checks with a person about: the owner picks it. */
function AsksFirst({
  text,
  editable,
  onSave,
}: {
  text: string;
  editable: boolean;
  onSave: (text: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles["teamRow"]}>
      <span className={styles["teamName"]}>Always checks with you</span>
      <span className={styles["teamWork"]}>{text}</span>
      {editable ? (
        <Move tone="quiet" size="small" onClick={() => setOpen(true)}>
          Change
        </Move>
      ) : (
        <span />
      )}
      {open ? (
        <AsksFirstSheet
          text={text}
          onSave={onSave}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

/** A switch for the owner; for anyone else, the setting's state in a word. */
function Toggle({
  on,
  editable,
  label,
  onToggle,
}: {
  on: boolean;
  editable: boolean;
  label: string;
  onToggle: (on: boolean) => void;
}) {
  if (!editable) {
    return <span className={own["state"]}>{on ? "On" : "Off"}</span>;
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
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
  const [open, setOpen] = useState(false);
  return (
    <div className={styles["teamTitle"]}>
      <h1 className={styles["title"]}>{name}</h1>
      {editable ? (
        <Move tone="quiet" size="small" onClick={() => setOpen(true)}>
          Rename
        </Move>
      ) : null}
      {open ? (
        <RenameSheet
          name={name}
          onRename={onRename}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

/**
 * Who you are on the team, and the way to your public page while public pages
 * are open. Account settings are one press away on the dock.
 */
function TeamAbout({ owner }: { owner: boolean }) {
  const { href } = usePublicPage();
  return (
    <p className={own["about"]}>
      {owner ? "You’re the owner" : "You’re a member"}
      {href ? (
        <>
          {" · "}
          <Link href={href} className={own["page"]}>
            Your public page
          </Link>
        </>
      ) : null}
    </p>
  );
}
