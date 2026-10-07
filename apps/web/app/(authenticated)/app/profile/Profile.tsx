"use client";
import { projectsResponseSchema } from "@buffalo/schema";
import Image from "next/image";
import { Link } from "next-view-transitions";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { toast } from "sonner";
import { z } from "zod";

import { ProfileModal } from "../components/ProfileModal";

import styles from "./Profile.module.css";
import { ProjectBriefs } from "./ProjectBriefs";

import { CohortTicket } from "@/components/public/cohort/CohortTicket";
import { useCohortRoom } from "@/components/public/cohort/useCohortMembership";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ArrowRight, ArrowUpRight, Link2, Plus } from "@/icons";
import type { CohortRoom } from "@/incubator/cohortRoom";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import {
  opportunitiesResponseSchema,
  type Opportunities,
} from "@/jobs/projectMatchContract";
import { clientRequest } from "@/lib/clientRequest";
import {
  BUILDER_CHANGED_EVENT,
  PROJECTS_CHANGED_EVENT,
} from "@/lib/projectEvents";
import {
  briefMatchesResponseSchema,
  type BriefMatch,
} from "@/organizations/briefMatchContract";
import { useAuthStore } from "@/stores/authStore";

/** The introduction fields this page shows, decoded from `/api/builder`. */
const introductionSchema = z.object({
  name: z.string(),
  handle: z.string(),
  oneLiner: z.string().nullish(),
  bio: z.string().nullish(),
  avatarUrl: z.string().nullish(),
});
const builderResponseSchema = z.object({
  builder: introductionSchema.nullable(),
});
export type Introduction = z.infer<typeof introductionSchema>;
type Project = z.infer<typeof projectsResponseSchema>["projects"][number];

export interface ProfileData {
  builder: Introduction | null;
  projects: Project[];
  opportunities: Opportunities | null;
  briefs?: BriefMatch[] | null;
}

export type ProfileState =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; data: ProfileData };

async function read<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
): Promise<z.infer<Schema>> {
  return schema.parse(
    await clientRequest<unknown>(path, { signal: AbortSignal.timeout(20000) }),
  );
}

async function loadProfile(): Promise<ProfileData> {
  const { builder } = await read("/api/builder", builderResponseSchema);
  if (!builder) {
    return { builder: null, projects: [], opportunities: null };
  }
  const [{ projects }, opportunities, briefs] = await Promise.all([
    read("/api/builder/projects", projectsResponseSchema),
    // Opportunities are extra: the page stands without them.
    read("/api/builder/opportunities", opportunitiesResponseSchema).catch(
      () => null,
    ),
    read("/api/builder/briefs", briefMatchesResponseSchema)
      .then((body) => body.matches)
      .catch(() => null),
  ]);
  return { builder, projects, opportunities, briefs };
}

/**
 * Your profile: who you are, the Tuesday room, what you are working on, and
 * what Buffalo already has for it. Built to stand on its own while the room is
 * still small — nothing here waits on other people signing up.
 */
export function Profile() {
  const uid = useAuthStore((s) => s.user?.uid);
  const room = useCohortRoom();
  const [state, setState] = useState<ProfileState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!uid) {
      return;
    }
    let live = true;
    void loadProfile()
      .then((data) => live && setState({ status: "ready", data }))
      .catch(
        () =>
          live &&
          setState((current) =>
            current.status === "ready" ? current : { status: "failed" },
          ),
      );
    return () => {
      live = false;
    };
  }, [uid, attempt]);

  useEffect(() => {
    const reload = () => setAttempt((value) => value + 1);
    window.addEventListener(BUILDER_CHANGED_EVENT, reload);
    window.addEventListener(PROJECTS_CHANGED_EVENT, reload);
    return () => {
      window.removeEventListener(BUILDER_CHANGED_EVENT, reload);
      window.removeEventListener(PROJECTS_CHANGED_EVENT, reload);
    };
  }, []);

  return (
    <>
      <ProfileView
        state={state}
        room={room}
        ticket={<CohortTicket onNavigate={() => undefined} />}
        editButton={editButton}
        onEdit={() => setEditing(true)}
        onRetry={() => setAttempt((value) => value + 1)}
      />
      <ProfileModal
        open={editing}
        onClose={() => setEditing(false)}
        finalFocus={editButton.current}
      />
    </>
  );
}

/** The profile as drawn from already-loaded data. */
export function ProfileView({
  state,
  room,
  ticket,
  editButton,
  onEdit,
  onRetry,
}: {
  state: ProfileState;
  room: CohortRoom | null;
  ticket: ReactNode;
  editButton?: RefObject<HTMLButtonElement | null>;
  onEdit: () => void;
  onRetry: () => void;
}) {
  if (state.status === "failed") {
    return (
      <div className={styles["page"]} role="alert">
        <p>Your profile couldn’t load.</p>
        <Button onClick={onRetry}>Try again</Button>
      </div>
    );
  }
  if (state.status === "loading") {
    return (
      <div className={styles["page"]}>
        <p role="status">Loading your profile…</p>
      </div>
    );
  }
  const { builder, projects, opportunities, briefs } = state.data;
  if (!builder) {
    return (
      <div className={styles["page"]}>
        <h1 className={styles["name"]}>Start with an introduction.</h1>
        <ButtonLink href="/join?start=account&redirect=%2Fapp%2Fprofile">
          Set up your profile <ArrowRight size={16} aria-hidden />
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className={styles["page"]}>
      <header className={styles["hero"]}>
        <Identity builder={builder} editButton={editButton} onEdit={onEdit} />
      </header>
      <Projects projects={projects} />
      <AlreadyInBuffalo opportunities={opportunities} />
      <ProjectBriefs matches={briefs ?? null} onRetry={onRetry} />
      <section className={styles["section"]} aria-labelledby="room-heading">
        <div className={styles["sectionHead"]}>
          <h2 id="room-heading">Room</h2>
        </div>
        <div className={styles["roomSection"]}>
          <Room room={room} ticket={ticket} />
        </div>
      </section>
    </div>
  );
}

function Identity({
  builder,
  editButton,
  onEdit,
}: {
  builder: Introduction;
  editButton?: RefObject<HTMLButtonElement | null>;
  onEdit: () => void;
}) {
  const [failedAvatar, setFailedAvatar] = useState<string>();
  const intro = builder.oneLiner || builder.bio || "";
  const initials =
    builder.name
      .trim()
      .split(/\s+/u)
      .map((part) => part[0])
      .slice(0, 2)
      .join("") || "You";
  const avatar = builder.avatarUrl;
  return (
    <div className={styles["who"]}>
      <p className={styles["handle"]}>
        {avatar && failedAvatar !== avatar ? (
          <Image
            unoptimized
            src={avatar}
            alt=""
            width={40}
            height={40}
            className={styles["avatar"]}
            onError={() => setFailedAvatar(avatar)}
          />
        ) : (
          <span className={styles["avatar"]} aria-hidden>
            {initials}
          </span>
        )}
        @{builder.handle}
      </p>
      <h1 className={styles["name"]}>{builder.name}</h1>
      {intro ? (
        <p className={styles["intro"]}>{intro}</p>
      ) : (
        <p className={`${styles["intro"]} ${styles["quiet"]}`}>
          Add one line about what you make, what you know, or what you’re
          working toward.
        </p>
      )}
      <div className={styles["actions"]}>
        <Button ref={editButton} variant="outline" onClick={onEdit}>
          Edit profile
        </Button>
        <Link className={styles["textLink"]} href="/app/profile-preview">
          See it as others do <ArrowUpRight size={16} aria-hidden />
        </Link>
      </div>
    </div>
  );
}

function roomLine(joined: boolean, members: number): string {
  if (joined) {
    const others = members - 1;
    if (others <= 0) {
      return "You’re the first on the list. Bring someone.";
    }
    return `You and ${others} ${others === 1 ? "other" : "others"} so far. The room fills in as people join.`;
  }
  if (members <= 0) {
    return "Nobody’s on the list yet — you could be first.";
  }
  return `${members} ${members === 1 ? "person is" : "people are"} on the list so far.`;
}

function Room({
  room,
  ticket,
}: {
  room: CohortRoom | null;
  ticket: ReactNode;
}) {
  const invite = () => {
    const url = `${window.location.origin}${WEEKLY_COHORT_NIGHT.path}`;
    void navigator.clipboard
      .writeText(url)
      .then(() =>
        toast.success("Link copied. Send it to someone who should be there."),
      )
      .catch(() => toast.error(`Copy this link instead: ${url}`));
  };
  return (
    <aside className={styles["room"]} aria-label="The Tuesday room">
      <div className={styles["roomHead"]}>
        <strong>
          {WEEKLY_COHORT_NIGHT.day} nights at {WEEKLY_COHORT_NIGHT.place}
        </strong>
        <p>{room ? roomLine(room.joined, room.members) : "\u00a0"}</p>
      </div>
      {ticket}
      <Button
        variant="link"
        size="content"
        type="button"
        className={styles["invite"]}
        onClick={invite}
      >
        <Link2 size={14} aria-hidden />
        Bring someone
      </Button>
    </aside>
  );
}

const PRIVACY_LABEL: Record<Project["privacy"], string> = {
  private: "Private",
  link: "Link only",
  public: "Public",
  encrypted: "Encrypted",
};

function Projects({ projects }: { projects: Project[] }) {
  return (
    <section className={styles["section"]} aria-labelledby="projects-heading">
      <div className={styles["sectionHead"]}>
        <div>
          <h2 id="projects-heading">Your projects</h2>
          <p>
            What you’re working on — and what you could bring on{" "}
            {WEEKLY_COHORT_NIGHT.day}. Each one stays private until you share
            it.
          </p>
        </div>
        <ButtonLink href="/app/projects/new" variant="outline">
          <Plus size={16} aria-hidden /> New project
        </ButtonLink>
      </div>
      <ul className={styles["grid"]}>
        {projects.map((project) => (
          <li key={project.id}>
            <Link href={`/app/${project.id}`} className={styles["project"]}>
              <small>{PRIVACY_LABEL[project.privacy]}</small>
              <h3>{project.title}</h3>
              {project.description ? <p>{project.description}</p> : null}
              {project.currentAsk ? (
                <div className={styles["ask"]}>
                  <small>Looking for</small>
                  <span>{project.currentAsk}</span>
                </div>
              ) : null}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/app/projects/new" className={styles["start"]}>
            <small>
              {projects.length ? "Another project" : "Your first project"}
            </small>
            <h3>Got something going? It can start as one line.</h3>
            <p>Import a GitHub repo or paste a PROJECT.md once it’s open.</p>
            <span className={styles["textLink"]}>
              Start a project <ArrowRight size={16} aria-hidden />
            </span>
          </Link>
        </li>
      </ul>
    </section>
  );
}

function AlreadyInBuffalo({
  opportunities,
}: {
  opportunities: Opportunities | null;
}) {
  if (!opportunities) {
    return null;
  }
  const { matches, openings } = opportunities;
  return (
    <section className={styles["section"]} aria-labelledby="buffalo-heading">
      <div className={styles["sectionHead"]}>
        <div>
          <h2 id="buffalo-heading">Already in Buffalo</h2>
          <p>
            Openings that fit your work, read from the jobs Buffalo Projects
            already publishes. Only you see these, and each one links to its
            source.
          </p>
        </div>
      </div>
      <ul className={styles["grid"]}>
        {matches.map((match) => (
          <li key={match.path}>
            <Link href={match.path} className={styles["opening"]}>
              <small>{match.kind}</small>
              <h3>{match.jobTitle}</h3>
              <span>
                {match.employer} · {match.location}
              </span>
              <p className={styles["because"]}>
                For {match.projectTitle} — shares “{match.because.join(", ")}”
              </p>
            </Link>
          </li>
        ))}
        {matches.length === 0 ? (
          <li className={styles["nothing"]}>
            <p>
              Nothing fits closely yet. Say what a project is looking for, or
              add skills to your profile, and this fills in.
            </p>
          </li>
        ) : null}
        <li>
          <Link href="/jobs" className={styles["openings"]}>
            <strong>{openings}</strong>
            <span>openings listed in Buffalo right now</span>
            <span className={styles["textLink"]}>
              Browse jobs <ArrowRight size={16} aria-hidden />
            </span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
