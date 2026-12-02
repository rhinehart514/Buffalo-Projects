"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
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
import { InviteSheet, RenameSheet } from "./TeamSheets";
import { TeamWeek } from "./TeamWeek";
import { fewNames } from "./teamWeekModel";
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
import type { TeamView } from "@/teams/contracts";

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
    <div className={cn(styles["teamPage"], enter["staged"])}>
      <header className={styles["teamHead"]}>
        <div>
          <Title
            name={teamTitle(view.team.name)}
            editable={owner}
            onRename={async (name) => {
              await teamClient.rename(view.team.id, name);
              say({ text: "Renamed.", irreversible: true });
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

      <ClaimOutcomes />

      <TeamWeek />

      {/* The Organization's work happens on its own page, not here. */}
      {view.organization ? (
        <WorkOnThePage organization={view.organization} />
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
      </section>

      <TeamProducts />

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
function Invite({ teamId }: { teamId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className={own["add"]}>
        <Button variant="move-quiet" size="sm" onClick={() => setOpen(true)}>
          Invite someone
        </Button>
      </span>
      {open ? (
        <InviteSheet teamId={teamId} onClose={() => setOpen(false)} />
      ) : null}
    </>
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
        <Button variant="move-quiet" size="sm" onClick={() => setOpen(true)}>
          Rename
        </Button>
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
 * are open. Account settings are one press away in the sidebar.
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
