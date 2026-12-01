"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { AgentSkillsSection } from "./AgentSkills";
import enter from "./Enter.module.css";
import styles from "./Instrument.module.css";
import { person } from "./modelShared";
import { ClaimOutcomes } from "./OrganizationClaim";
import { usePublicPage } from "./PublicPageLink";
import { Standby } from "./Standby";
import type { TableModel } from "./tableModel";
import { rowMove, teamTitle, yourTeamName } from "./teamName";
import { SpeaksFor, WorkOnThePage } from "./TeamOrganization";
import { TeamProducts } from "./TeamProducts";
import own from "./TeamScreen.module.css";
import { HandOverSheet, InviteSheet, RenameSheet } from "./TeamSheets";
import { TeamWeek } from "./TeamWeek";
import { fewNames, teamRows } from "./teamWeekModel";
import { useProfile } from "./useProfile";

import { say } from "@/components/patterns/Say/say";
import { sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Face } from "@/components/ui/Face";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Thumb } from "@/components/ui/Thumb";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { teamClient, type MyTeam, type SharedWork } from "@/teams/client";
import type { TeamInviteLine, TeamView } from "@/teams/contracts";

type Load =
  | { status: "loading" | "error" }
  | { status: "none" }
  | {
      status: "ready";
      teams: MyTeam[];
      view: TeamView;
      shared: SharedWork;
      /** The links still waiting to be used; only the owner reads them. */
      invites: TeamInviteLine[];
      nowMs: number;
    };

const ENDS = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
});

/**
 * Team: who's in it, what its agent may do on its own, and what the team can
 * see. The team owns its work; private projects stay with whoever made them.
 */
export function TeamScreen({ team: opening }: { team: string | null }) {
  const me = useAuthStore((state) => state.user?.uid);
  const router = useRouter();
  const profile = useProfile();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [chosen, setChosen] = useState<string | null>(opening);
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
      const invites =
        view.you === "owner" ? await teamClient.invites(team.id) : [];
      setLoad({
        status: "ready",
        teams,
        view,
        shared,
        invites,
        nowMs: Date.now(),
      });
    } catch {
      setLoad({ status: "error" });
    }
  }, [chosen]);
  useEffect(() => {
    void read();
  }, [read]);
  // The address names the team on screen, so a reload or a shared link opens it.
  const pick = (teamId: string | null) => {
    setChosen(teamId);
    router.replace(
      teamId ? `/app/team?team=${encodeURIComponent(teamId)}` : "/app/team",
      { scroll: false },
    );
  };
  const ownRows = profile.status === "ready" ? profile.model.rows : null;
  const rows = useMemo(
    () =>
      load.status === "ready"
        ? teamRows(ownRows ?? [], load.view.team, load.shared, load.nowMs)
        : [],
    [load, ownRows],
  );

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
  const { view, teams, shared, invites } = load;
  const owner = view.you === "owner";
  const others = view.members.filter((member) => member.uid !== me);
  return (
    <div className={cn(styles["teamPage"], enter["staged"])}>
      <header className={styles["teamHead"]}>
        <div>
          {/* Keyed by team: a half-asked Delete never carries over to the next team. */}
          <Title
            key={view.team.id}
            name={teamTitle(view.team.name)}
            editable={owner}
            onRename={async (name) => {
              await teamClient.rename(view.team.id, name);
              say({ text: "Renamed.", irreversible: true });
              await read();
            }}
          >
            {owner ? (
              <OwnerMoves
                name={teamTitle(view.team.name)}
                others={others}
                onHandOver={async (uid, name) => {
                  await teamClient.handOver(view.team.id, uid);
                  say({
                    text: `${name} owns the team now.`,
                    irreversible: true,
                  });
                  await read();
                }}
                onEnd={async () => {
                  await teamClient.end(view.team.id);
                  say({
                    text: `${teamTitle(view.team.name)} is deleted.`,
                    irreversible: true,
                  });
                  pick(null);
                  await read();
                }}
              />
            ) : null}
          </Title>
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
                onClick={() => pick(team.id)}
              >
                {teamTitle(team.name)}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      <ClaimOutcomes />

      <TeamWeek rows={rows} />

      {/* The Organization's work happens on its own page, not here. */}
      {view.organization ? (
        <WorkOnThePage organization={view.organization} />
      ) : null}

      <section className={styles["teamGroup"]} aria-labelledby="team-people">
        <h2 id="team-people" className={styles["groupLabel"]}>
          People <span className={styles["mono"]}>{view.members.length}</span>
        </h2>
        <Invite teamId={view.team.id} onClose={() => void read()} />
        <div className={own["rows"]}>
          {view.members.map((member) => {
            const work =
              shared.members.find((part) => part.person.uid === member.uid)
                ?.projects ?? [];
            return (
              <div
                key={`${view.team.id}:${member.uid}`}
                className={styles["teamRow"]}
              >
                <Face
                  person={person(member.name, member.login ?? undefined)}
                  size={28}
                />
                <span className={styles["teamName"]}>{member.name}</span>
                <span className={styles["mono"]}>
                  {member.role === "owner" ? "owner" : "member"}
                </span>
                <span
                  className={cn(styles["teamWork"], own["work"])}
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
                            irreversible: true,
                          });
                          if (member.uid === me) {
                            pick(null);
                          }
                          await read();
                        } catch {
                          say({
                            text:
                              member.uid === me
                                ? "Couldn’t leave the team. You’re still on it."
                                : `Couldn’t remove ${member.name}. They’re still on the team.`,
                            keep: true,
                            irreversible: true,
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
        {owner && invites.length > 0 ? (
          <WaitingInvites
            invites={invites}
            onEnd={async (token) => {
              await teamClient.revokeInvite(view.team.id, token);
              say({
                text: "That link has ended. Opening it now says so.",
                irreversible: true,
              });
              await read();
            }}
          />
        ) : null}
      </section>

      <TeamProducts rows={rows} />

      <AgentSkillsSection teamId={view.team.id} />
    </div>
  );
}

function StartTeam({ onStarted }: { onStarted: () => void }) {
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
      say({
        text: `${name.trim()} started. Invite someone next.`,
        irreversible: true,
      });
      onStarted();
    } catch {
      setProblem("Couldn’t start the team. Try again.");
    } finally {
      setWorking(undefined);
    }
  };
  return (
    <div className={cn(own["start"], enter["staged"])}>
      <div className={own["startAsk"]}>
        <ClaimOutcomes />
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
            className={cn(sheet["text"], own["startField"])}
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
          <Button variant="move" type="submit" working={working}>
            Start the team
          </Button>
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
function Invite({ teamId, onClose }: { teamId: string; onClose: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className={own["add"]}>
        <Button variant="move-quiet" size="sm" onClick={() => setOpen(true)}>
          Invite someone
        </Button>
      </span>
      {open ? (
        <InviteSheet
          teamId={teamId}
          onClose={() => {
            setOpen(false);
            onClose();
          }}
        />
      ) : null}
    </>
  );
}

/** The team's name as the page title; the owner can change it. */
function Title({
  name,
  editable,
  onRename,
  children,
}: {
  name: string;
  editable: boolean;
  onRename: (name: string) => Promise<void>;
  /** The owner's other moves on the team, after Rename. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles["teamTitle"]}>
      <h1 className={styles["title"]}>{name}</h1>
      {editable ? (
        <Button variant="move-quiet" size="sm" onClick={() => setOpen(true)}>
          Rename
        </Button>
      ) : null}
      {children}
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

/**
 * The owner's ways out: hand the team to someone already on it (then leave
 * like anyone), or delete it for everyone. Projects stay with whoever made them.
 */
function OwnerMoves({
  name,
  others,
  onHandOver,
  onEnd,
}: {
  name: string;
  others: TeamView["members"];
  onHandOver: (uid: string, name: string) => Promise<void>;
  onEnd: () => Promise<void>;
}) {
  const [handing, setHanding] = useState(false);
  const [ending, setEnding] = useState(false);
  return (
    <>
      {others.length > 0 ? (
        <Button variant="move-quiet" size="sm" onClick={() => setHanding(true)}>
          Hand over
        </Button>
      ) : null}
      <ConfirmButton
        label="Delete team"
        confirm={`Delete ${name} for everyone`}
        keep="Cancel"
        busy={ending}
        onConfirm={() =>
          void (async () => {
            setEnding(true);
            try {
              await onEnd();
            } catch {
              say({
                text: "Couldn’t delete the team. It’s still here.",
                keep: true,
                irreversible: true,
              });
            } finally {
              setEnding(false);
            }
          })()
        }
      />
      {handing ? (
        <HandOverSheet
          members={others}
          onHandOver={onHandOver}
          onClose={() => setHanding(false)}
        />
      ) : null}
    </>
  );
}

/** Links the owner made or a member made that nobody has used yet. */
function WaitingInvites({
  invites,
  onEnd,
}: {
  invites: readonly TeamInviteLine[];
  onEnd: (token: string) => Promise<void>;
}) {
  return (
    <div className={own["invites"]}>
      <h3 className={own["invitesHead"]}>
        Invites nobody has used{" "}
        <span className={styles["mono"]}>{invites.length}</span>
      </h3>
      {invites.map((invite) => (
        <div key={invite.token} className={own["invite"]}>
          <span className={own["inviteText"]}>
            <span className={own["inviteFor"]}>
              {invite.label ? `For ${invite.label}` : "Unnamed link"}
            </span>
            <span className={own["inviteWhen"]}>
              {invite.invitedBy} · ends{" "}
              {ENDS.format(new Date(invite.expiresAt))}
            </span>
          </span>
          <ConfirmButton
            label="End"
            confirm="End this link"
            keep="Cancel"
            onConfirm={() =>
              void onEnd(invite.token).catch(() => {
                say({
                  text: "Couldn’t end that link. It still works.",
                  keep: true,
                  irreversible: true,
                });
              })
            }
          />
        </div>
      ))}
    </div>
  );
}
