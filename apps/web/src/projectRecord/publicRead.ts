import {
  EVENT_KIND_RULES,
  recordProjectSchema,
  recordSourceSchema,
  type EventKind,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
  type RecordStage,
  type SourceKind,
} from "@buffalo/schema";
import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { readHandleHolder, readStoredBuilder } from "./accountStore";
import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import {
  countsInPublic,
  foldState,
  publicView,
  sourceStandsBehind,
  unread,
} from "./core";
import { readStoredEvent } from "./eventLogStore";
import {
  currentStates,
  eachOf,
  LOOKS_AT_ONCE,
  type CurrentState,
} from "./foldStore";
import {
  https,
  shownBySources,
  withoutProof,
  type AgentHere,
  type ListCard,
} from "./listCard";
import { proofAsk, type ProofAsk } from "./read/proof";
import { keepPicture } from "./readingsCache";
import { takenElsewhere } from "./sourceProofStore";
import { readProjectFacts, type SourceFacts } from "./sourceReadStore";
import { readStarters } from "./starterStore";

import {
  BuilderHydrationError,
  hydrateBuilderDocument,
} from "@/domain/builderHydration";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";

/**
 * The one read layer for builder and project pages, their JSON, share images,
 * badges, the sitemap and the public MCP. Everything comes from the record:
 * the builder document for the person, the project record for their work.
 *
 * Anyone but the owner sees a public builder's public projects and only the
 * lines the owner published (core.ts `publicView`). The owner sees every
 * project and every line, with `isOwner: true`. Someone else on a project
 * (its team, or added by its owners) sees that project's every line too,
 * with their `role` and never `isOwner`. Email, members, loops and agent
 * work never leave this module.
 */

export type { RecordStage as PublicStage };

export interface PublicSource {
  readonly kind: SourceKind;
  readonly label: string;
  readonly url: string | null;
  /**
   * Its own people only: an outside service's page not confirmed yet, with
   * the code to put on it. `taken`: another project confirmed it first, so it
   * holds nothing here.
   */
  readonly confirm?: (ProofAsk & { readonly taken: boolean }) | null;
}

/** Where a line or fact came from, and when the record read it. */
export interface LineSource {
  readonly kind: SourceKind;
  readonly label: string;
}

interface Sourced {
  /** A source said it that isn't shown to this reader: said, and never which. */
  readonly sourceHidden?: boolean;
}

/** One dated thing that happened on a project. */
export interface PublicLine extends Sourced {
  readonly id: string;
  readonly kind: EventKind;
  readonly title: string;
  /** When it happened. */
  readonly at: string;
  /** When the record read or wrote it. */
  readonly checkedAt: string;
  /** The event's own address, else its source's. */
  readonly url: string | null;
  readonly source: LineSource | null;
  /** The source's own adapter, or the record's nightly watch, wrote it. */
  readonly sourced: boolean;
  /** Shown to visitors. Always true on a visitor's read. */
  readonly published: boolean;
  /** Whether the owner may ever show it (EVENT_KIND_RULES). Owner reads only matter. */
  readonly publishable: boolean;
}

/** The newest value of something the record keeps one of: stars, license, users. */
export interface PublicFact extends Sourced {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly unit: string;
  readonly at: string;
  readonly checkedAt: string;
  readonly url: string | null;
  readonly source: LineSource | null;
  readonly sourced: boolean;
  readonly published: boolean;
  readonly publishable: boolean;
}

export type ContactKind = "email" | "site" | "social";

/** The one way to reach a builder that they chose to show visitors. */
export interface ContactLink {
  readonly kind: ContactKind;
  readonly url: string;
}

export interface PublicBuilder {
  readonly handle: string;
  readonly name: string;
  readonly bio: string | null;
  readonly avatarUrl: string | null;
  readonly links: {
    readonly website: string | null;
    readonly github: string | null;
    readonly linkedin: string | null;
    readonly twitter: string | null;
  };
  readonly contact: ContactLink | null;
  /** Where they are, only when a source said so, with that source. */
  readonly place: PublicPlace | null;
  /** `/b/{handle}` */
  readonly path: string;
}

export interface PublicPlace {
  readonly text: string;
  readonly source: string;
  readonly checkedAt: string;
}

export interface ProjectCard {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** From what sources wrote, never typed (state.publicStage). */
  readonly stage: RecordStage;
  readonly picture: string | null;
  readonly visibility: RecordProject["visibility"];
  readonly status: RecordProject["status"];
  /** Newest thing a source itself wrote; null when nothing has. */
  readonly lastSourcedAt: string | null;
  /** `/b/{handle}/{id}` */
  readonly path: string;
}

export interface ProjectView extends ProjectCard {
  readonly sources: readonly PublicSource[];
  readonly facts: readonly PublicFact[];
  /** Newest first. */
  readonly lines: readonly PublicLine[];
  /**
   * Read by link: a source on it isn't confirmed as its owner's, so it is
   * left out here. Says that much and never which one.
   */
  readonly unconfirmed?: true;
}

export interface BuilderPage {
  readonly builder: PublicBuilder;
  readonly projects: readonly ProjectView[];
  readonly isOwner: boolean;
  /** Owner reads only: the builder's privacy setting. */
  readonly privacy: "public" | "link" | "private" | null;
}

/** The handle moved; send the reader to the new one. */
export interface BuilderMoved {
  readonly movedTo: string;
}

export interface ProjectPage {
  readonly builder: PublicBuilder;
  readonly project: ProjectView;
  readonly isOwner: boolean;
  /**
   * The reader's place on the project: "owner" on their own, "contributor" or
   * "viewer" when someone else's project has them on it (its team, or its
   * owners added them); null for a link's reader.
   */
  readonly role: MemberRole | null;
  /** They started it, or took that over: the one person who can delete it. */
  readonly canDelete: boolean;
}

export type MemberRole = RecordProject["members"][string];

/** A project as its own people's list shows it: never its lines or facts. */
export interface ListedProject extends ProjectCard {
  readonly sources: readonly PublicSource[];
}

/** One project a person is on, as their list needs it. */
export interface YourListedProject {
  readonly view: ListedProject;
  readonly role: MemberRole;
  /** They started it, or took that over: the one person who can delete it. */
  readonly canDelete: boolean;
  /** Whose it is when it isn't theirs: the owner whose handle its address is under. */
  readonly ownerName: string | null;
  readonly memberIds: readonly string[];
  readonly createdAt: string;
  /** The last thing each agent key wrote among its newest events. */
  readonly here: readonly AgentHere[];
}

const LINES = 60;
const RECENT_EVENTS = 200;
const FACT_KINDS = new Set<EventKind>(["measure", "reading"]);

/* ---------- builders ---------- */

interface LoadedBuilder {
  readonly uid: string;
  readonly builder: PublicBuilder;
  readonly privacy: "public" | "link" | "private";
}

const contactSchema = z.object({
  kind: z.enum(["email", "site", "social"]),
  url: z.string().trim().min(1).max(2048),
});

const contactHolderSchema = z.object({ contact: contactSchema });

const placeHolderSchema = z.object({
  placeEvidence: z.object({
    text: z.string().min(1).max(120),
    source: z.url({ protocol: /^https$/u }),
    checkedAt: z.string(),
  }),
});

/** The place line claim wrote from a source (`placeEvidence`), or nothing. */
export function readPlace(
  builder: DocumentData | undefined,
): PublicPlace | null {
  return placeHolderSchema.safeParse(builder).data?.placeEvidence ?? null;
}

/** The contact a builder chose (their document's `contact`): https for site or social, mailto for email. */
export function readContact(
  builder: DocumentData | undefined,
): ContactLink | null {
  const parsed = contactHolderSchema.safeParse(builder);
  if (!parsed.success) {
    return null;
  }
  const { kind, url } = parsed.data.contact;
  try {
    const address = new URL(
      kind === "email" && !url.includes(":") ? `mailto:${url}` : url,
    );
    const ok =
      kind === "email"
        ? address.protocol === "mailto:"
        : address.protocol === "https:";
    return ok ? { kind, url: address.href } : null;
  } catch {
    return null;
  }
}

function toBuilder(
  uid: string,
  data: DocumentData | undefined,
): LoadedBuilder | null {
  let hydrated;
  try {
    hydrated = hydrateBuilderDocument(uid, data);
  } catch (error) {
    if (error instanceof BuilderHydrationError) {
      return null;
    }
    throw error;
  }
  if (!hydrated.handle || isBuilderAccountDisabled(hydrated)) {
    return null;
  }
  const social = hydrated.socialLinks ?? {};
  return {
    uid,
    privacy: hydrated.privacy,
    builder: {
      handle: hydrated.handle,
      name: hydrated.name,
      bio: hydrated.bio?.trim() || null,
      avatarUrl: https(hydrated.avatarUrl),
      links: {
        website: https(social.website),
        github: https(social.github),
        linkedin: https(social.linkedin),
        twitter: https(social.twitter),
      },
      contact: readContact(data),
      place: readPlace(data),
      path: `/b/${encodeURIComponent(hydrated.handle)}`,
    },
  };
}

async function loadBuilder(
  db: Firestore,
  handle: string,
): Promise<LoadedBuilder | BuilderMoved | null> {
  const holder = await readHandleHolder(db, handle);
  const loaded = holder ? toBuilder(holder.uid, holder.stored) : null;
  if (!holder || !loaded) {
    return null;
  }
  if (holder.indexed && loaded.builder.handle !== handle) {
    // A retired handle answers only with where its owner went.
    return holder.indexed.retired ? { movedTo: loaded.builder.handle } : null;
  }
  return loaded;
}

/**
 * May this reader see this builder at all? Only the owner: nothing about a
 * builder is public (12/8, 12/9). A stored "public" privacy changes nothing.
 */
export function builderVisible(
  loaded: LoadedBuilder,
  viewerUid: string | null,
) {
  return viewerUid !== null && viewerUid === loaded.uid;
}

/* ---------- projects ---------- */

interface ProjectParts {
  readonly project: RecordProject;
  readonly sources: readonly RecordSource[];
  readonly events: readonly RecordEvent[];
  /** What each repository or site said in words when it was last read. */
  readonly sourceFacts: readonly SourceFacts[];
  /** Unconfirmed sources another project has since confirmed. */
  readonly taken: ReadonlySet<RecordSource>;
}

async function readProjectParts(
  db: Firestore,
  project: RecordProject,
): Promise<ProjectParts> {
  const base = projectRef(db, project.id);
  const [sources, recent, latest, sourceFacts] = await Promise.all([
    base.collection(RECORD_COLLECTIONS.sources).get(),
    base
      .collection(RECORD_COLLECTIONS.events)
      .orderBy("recordedAt", "desc")
      .limit(RECENT_EVENTS)
      .get(),
    base.collection(RECORD_COLLECTIONS.latest).limit(500).get(),
    readProjectFacts(db, project.id),
  ]);
  const recentEvents = recent.docs.flatMap((d) => {
    const event = readStoredEvent(d.data());
    return event ? [event] : [];
  });
  const seen = new Set(recentEvents.map((e) => e.id));
  const latestEvents = latest.docs.flatMap((d) => {
    const event = readStoredEvent(d.data());
    return event && !seen.has(event.id) ? [event] : [];
  });
  const parsedSources = sources.docs.flatMap((d) => {
    const parsed = recordSourceSchema.safeParse(d.data());
    return parsed.success ? [parsed.data] : [];
  });
  return {
    project,
    sources: parsedSources,
    events: [...recentEvents, ...latestEvents],
    sourceFacts,
    taken: await takenElsewhere(db, parsedSources),
  };
}

function parseProject(data: DocumentData | undefined): RecordProject | null {
  const parsed = recordProjectSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

function isOwnerOf(project: RecordProject, uid: string | null): boolean {
  return uid !== null && project.members[uid] === "owner";
}

const pathOf = (handle: string, projectId: string) =>
  `/b/${encodeURIComponent(handle)}/${encodeURIComponent(projectId)}`;

/** The first picture a source's own page or README showed. */
function pictureOfFacts(facts: readonly SourceFacts[]): string | null {
  return (
    facts
      .map(({ picture }) => https(picture?.url))
      .find((url) => url !== null) ?? null
  );
}

/** Each source still waiting on proof, with what it asks of its own people. */
function waitingSources<S extends ListCard["sources"][number]>(
  waiting: readonly S[],
  taken: ReadonlySet<S>,
): PublicSource[] {
  return waiting.flatMap((s) => {
    const ask = proofAsk(s);
    return ask
      ? [
          {
            kind: s.kind,
            label: s.label,
            url: s.url,
            confirm: { ...ask, taken: taken.has(s) },
          },
        ]
      : [];
  });
}

const factDataSchema = z.object({
  name: z.string().min(1),
  value: z.union([z.number(), z.string()]),
  unit: z.string().optional(),
});

function compose(
  parts: ProjectParts,
  handle: string,
  /** One of its people (an owner, or anyone on it): every line and source. */
  owner: boolean,
  now: Date,
  /** Opened by a link its owner sent: readable without being public. */
  viaLink = false,
): ProjectView | null {
  const { project, events, sourceFacts } = parts;
  // An unconfirmed source is read for nothing; only its own people see it,
  // asking for its code. A repository waiting to be shown as theirs is read,
  // and counts for them alone: anyone else gets the project without it.
  const sources = parts.sources.filter((s) => (owner ? !unread(s) : !s.proof));
  const waiting = owner ? parts.sources.filter((s) => s.proof) : [];
  // Its own people see the Stage their repository's work reaches while it
  // waits; nobody else is handed that repository at all (above).
  const state = foldState({
    project,
    sources: withoutProof(sources),
    events,
    now,
  });
  // The world's view: null unless public; only published, publishable events.
  const world = publicView({ project, state, events });
  if (!owner && !world && !viaLink) {
    return null;
  }
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const lineSource = (e: RecordEvent): RecordSource | null =>
    e.sourceId ? (sourceById.get(e.sourceId) ?? null) : null;
  const shown = (e: RecordEvent) =>
    !EVENT_KIND_RULES[e.kind].internal &&
    !(e.expiresAt && Date.parse(e.expiresAt) <= now.getTime()) &&
    (owner || (e.published && EVENT_KIND_RULES[e.kind].publishable));
  const visibleEvents = events.filter(shown);
  const base = (e: RecordEvent) => {
    const held = lineSource(e);
    // A line its owner published says its words to everyone. Where it came
    // from is said only when that source is shown too: a private repository's
    // name and address stay with the project's own people.
    const source = owner || (held && countsInPublic(held)) ? held : null;
    const address =
      owner || source || e.sourceId === null
        ? (e.url ?? source?.url ?? null)
        : null;
    return {
      id: e.id,
      at: e.at,
      checkedAt: e.recordedAt,
      url: address,
      source: source ? { kind: source.kind, label: source.label } : null,
      sourceHidden: !owner && !source && e.sourceId !== null,
      sourced: sourceStandsBehind(e, source) !== null,
      published: e.published,
      publishable: EVENT_KIND_RULES[e.kind].publishable,
    };
  };

  const factsByKey = new Map<string, PublicFact>();
  const lines: PublicLine[] = [];
  for (const event of visibleEvents) {
    const data = FACT_KINDS.has(event.kind)
      ? factDataSchema.safeParse(event.data).data
      : undefined;
    if (data) {
      const key = event.supersedeKey ?? `${event.kind}:${data.name}`;
      const held = factsByKey.get(key);
      if (!held || held.at < event.at) {
        factsByKey.set(key, {
          ...base(event),
          name: data.name,
          value: String(data.value),
          unit: data.unit ?? "",
        });
      }
      continue;
    }
    if (event.supersedeKey !== null) {
      // Checks and focus: the newest stands for the rest, and none is a line.
      continue;
    }
    lines.push({ ...base(event), kind: event.kind, title: event.title });
  }
  lines.sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));

  // One still waiting is listed once, below, with what it asks.
  const shownSources = sources.filter(
    (s) => !s.proof && (owner || s.countsPublicly),
  );
  // What a shown source said about itself, read as a whole: public answers,
  // each line kept with the address it came from.
  const readFacts = sourceFacts.flatMap((facts) => {
    const source = sourceById.get(facts.sourceId);
    return source && (owner || countsInPublic(source))
      ? [{ facts, source }]
      : [];
  });
  for (const { facts, source } of readFacts) {
    for (const line of facts.lines) {
      const key = `${facts.kind}:${line.name}`;
      if (!factsByKey.has(key)) {
        factsByKey.set(key, {
          id: `${facts.sourceId}:${line.name}`,
          name: line.name,
          value: line.text,
          unit: "",
          at: facts.readAt,
          checkedAt: facts.readAt,
          url: https(line.source),
          source: { kind: source.kind, label: source.label },
          sourced: true,
          published: true,
          publishable: false,
        });
      }
    }
  }
  const { lastSourcedAt, picture } = shownBySources(sources, events);
  return {
    id: project.id,
    name: project.name,
    description: project.line,
    stage: state.publicStage,
    picture: picture ?? pictureOfFacts(readFacts.map(({ facts }) => facts)),
    visibility: project.visibility,
    status: project.status,
    lastSourcedAt,
    path: pathOf(handle, project.id),
    sources: [
      ...shownSources.map((s) => ({
        kind: s.kind,
        label: s.label,
        url: s.url,
      })),
      ...waitingSources(waiting, parts.taken),
    ],
    facts: [...factsByKey.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
    lines: lines.slice(0, LINES),
    unconfirmed:
      viaLink && !owner && parts.sources.some((s) => s.proof)
        ? true
        : undefined,
  };
}

/** A page reads each project's whole record, so it stops at this many. */
export const PROJECTS_SHOWN = 200;

const membersOnly = z.object({
  members: z.record(z.string(), z.string()),
});

/**
 * Whether this person is on more projects than their pages read. One left
 * with no owner is archived and on no page, so it doesn't count. Only a note
 * hangs on this: when it can't be told, the list still loads without it.
 */
export async function pastProjectsShown(
  db: Firestore,
  uid: string,
): Promise<boolean> {
  try {
    const theirs = db
      .collection(RECORD_COLLECTIONS.projects)
      .where("memberIds", "array-contains", uid);
    const found = await theirs
      .limit(PROJECTS_SHOWN + 1)
      .count()
      .get();
    if (found.data().count <= PROJECTS_SHOWN) {
      return false;
    }
    const past = await theirs
      .select("members")
      .offset(PROJECTS_SHOWN)
      .limit(PROJECTS_SHOWN)
      .get();
    return past.docs.some((each) => {
      const read = membersOnly.safeParse(each.data());
      return read.success && Object.values(read.data.members).includes("owner");
    });
  } catch {
    return false;
  }
}

async function projectsOf(
  db: Firestore,
  uid: string,
  owner: boolean,
): Promise<RecordProject[]> {
  let query = db
    .collection(RECORD_COLLECTIONS.projects)
    .where("memberIds", "array-contains", uid);
  if (!owner) {
    query = query.where("visibility", "==", "public");
  }
  const snap = await query.limit(PROJECTS_SHOWN).get();
  return snap.docs.flatMap((d) => {
    const project = parseProject(d.data());
    // Only projects this builder owns are theirs to show.
    return project && project.members[uid] === "owner" ? [project] : [];
  });
}

function byRecent(a: ProjectCard, b: ProjectCard) {
  return (
    (b.lastSourcedAt ?? "").localeCompare(a.lastSourcedAt ?? "") ||
    a.name.localeCompare(b.name)
  );
}

/**
 * The owner as one of their project's people sees them: name and handle,
 * never their profile's links, contact or place.
 */
function ownerOnly(builder: PublicBuilder): PublicBuilder {
  return {
    ...builder,
    bio: null,
    avatarUrl: null,
    links: { website: null, github: null, linkedin: null, twitter: null },
    contact: null,
    place: null,
  };
}

function roleOf(
  project: RecordProject,
  uid: string | null,
): MemberRole | undefined {
  return uid !== null && Object.hasOwn(project.members, uid)
    ? project.members[uid]
    : undefined;
}

/** The first owner with a page to put the project's address under. */
async function ownerOf(
  db: Firestore,
  project: RecordProject,
): Promise<LoadedBuilder | null> {
  for (const [uid, role] of Object.entries(project.members)) {
    if (role !== "owner") {
      continue;
    }
    const stored = await readStoredBuilder(db, uid);
    const loaded = stored ? toBuilder(uid, stored) : null;
    if (loaded) {
      return loaded;
    }
  }
  return null;
}

/* ---------- reads ---------- */

/**
 * The picture each project's list row shows: one an event carried, else what
 * its sources' own pages showed, kept until one of them is read again.
 */
async function listedPictures(
  db: Firestore,
  states: ReadonlyMap<string, CurrentState>,
): Promise<Map<string, string | null>> {
  const pictures = new Map<string, string | null>();
  await eachOf(
    [...states],
    LOOKS_AT_ONCE,
    async ([id, { card, factsPicture: kept }]) => {
      if (card.picture !== null || card.sources.length === 0) {
        pictures.set(id, card.picture);
        return;
      }
      if (kept.url !== undefined) {
        pictures.set(id, kept.url);
        return;
      }
      const read = new Set(
        card.sources.filter((s) => !unread(s)).map((s) => s.id),
      );
      const url = pictureOfFacts(
        (await readProjectFacts(db, id)).filter((f) => read.has(f.sourceId)),
      );
      await keepPicture(db, id, kept, url);
      pictures.set(id, url);
    },
  );
  return pictures;
}

/**
 * Every project this person is on: their own, then the ones someone else owns
 * that they are on (its team, or its owners added them), each under its
 * owner's address and as its own people see it. There the moment they are on
 * it and gone the moment they are not: membership is read from the project
 * itself every time, before anything kept of it. Null for an account with no
 * page of its own.
 */
export async function readYourList(
  db: Firestore,
  handle: string,
  uid: string,
  now: Date = new Date(),
): Promise<YourListedProject[] | null> {
  const [loaded, snap] = await Promise.all([
    loadBuilder(db, handle),
    db
      .collection(RECORD_COLLECTIONS.projects)
      .where("memberIds", "array-contains", uid)
      .limit(PROJECTS_SHOWN)
      .get(),
  ]);
  if (!loaded || "movedTo" in loaded || !builderVisible(loaded, uid)) {
    return null;
  }
  const on = (
    await Promise.all(
      snap.docs.map(async (d) => {
        const project = parseProject(d.data());
        const role = project ? roleOf(project, uid) : undefined;
        if (!project || !role) {
          return [];
        }
        const owner = role === "owner" ? loaded : await ownerOf(db, project);
        return owner ? [{ project, role, owner: owner.builder }] : [];
      }),
    )
  ).flat();
  const states = await currentStates(
    db,
    on.map(({ project }) => project),
    now,
  );
  const [starters, pictures, taken] = await Promise.all([
    readStarters(
      db,
      on.map(({ project }) => project),
    ),
    listedPictures(db, states),
    takenElsewhere(
      db,
      [...states.values()].flatMap(({ card }) => card.sources),
    ),
  ]);
  const listed = on.flatMap(({ project, role, owner }): YourListedProject[] => {
    const card = states.get(project.id)?.card;
    return card
      ? [
          {
            view: {
              id: project.id,
              name: project.name,
              description: project.line,
              stage: card.stage,
              picture: pictures.get(project.id) ?? null,
              visibility: project.visibility,
              status: project.status,
              lastSourcedAt: card.lastSourcedAt,
              path: pathOf(owner.handle, project.id),
              sources: [
                ...card.sources
                  .filter((s) => !s.proof)
                  .map(({ kind, label, url }) => ({ kind, label, url })),
                ...waitingSources(
                  card.sources.filter((s) => s.proof),
                  taken,
                ),
              ],
            },
            role,
            canDelete: starters.get(project.id) === uid,
            ownerName: role === "owner" ? null : owner.name,
            memberIds: project.memberIds,
            createdAt: project.createdAt,
            here: card.here,
          },
        ]
      : [];
  });
  return listed.sort(
    (a, b) =>
      Number(a.role !== "owner") - Number(b.role !== "owner") ||
      byRecent(a.view, b.view),
  );
}

/**
 * A builder's page. Null when this reader may not see it; `movedTo` when the
 * handle was retired and the builder's new page is visible to this reader.
 */
export async function readBuilderPage(
  db: Firestore,
  handle: string,
  viewerUid: string | null,
  now: Date = new Date(),
): Promise<BuilderPage | BuilderMoved | null> {
  const loaded = await loadBuilder(db, handle);
  if (!loaded) {
    return null;
  }
  if ("movedTo" in loaded) {
    const current = await loadBuilder(db, loaded.movedTo);
    return current &&
      !("movedTo" in current) &&
      builderVisible(current, viewerUid)
      ? loaded
      : null;
  }
  if (!builderVisible(loaded, viewerUid)) {
    return null;
  }
  const isOwner = viewerUid === loaded.uid;
  const projects = await projectsOf(db, loaded.uid, isOwner);
  const views = (
    await Promise.all(
      projects.map(async (project) =>
        compose(
          await readProjectParts(db, project),
          loaded.builder.handle,
          isOwner,
          now,
        ),
      ),
    )
  ).filter((view): view is ProjectView => view !== null);
  return {
    builder: loaded.builder,
    projects: views.sort(byRecent),
    isOwner,
    privacy: isOwner ? loaded.privacy : null,
  };
}

/** One project on a builder's page, or null when this reader may not see it. */
export async function readProjectPage(
  db: Firestore,
  handle: string,
  projectId: string,
  viewerUid: string | null,
  now: Date = new Date(),
): Promise<ProjectPage | null> {
  if (!/^[A-Za-z0-9_-]{1,128}$/u.test(projectId)) {
    return null;
  }
  if (viewerUid === null) {
    return null;
  }
  const loaded = await loadBuilder(db, handle);
  if (!loaded || "movedTo" in loaded) {
    return null;
  }
  const snap = await projectRef(db, projectId).get();
  const project = snap.exists ? parseProject(snap.data()) : null;
  if (!project || project.members[loaded.uid] !== "owner") {
    return null;
  }
  if (builderVisible(loaded, viewerUid)) {
    const isOwner = viewerUid === loaded.uid && isOwnerOf(project, viewerUid);
    const [parts, starters] = await Promise.all([
      readProjectParts(db, project),
      readStarters(db, [project]),
    ]);
    const view = compose(parts, loaded.builder.handle, isOwner, now);
    return view
      ? {
          builder: loaded.builder,
          project: view,
          isOwner,
          role: isOwner ? "owner" : null,
          canDelete: isOwner && starters.get(project.id) === viewerUid,
        }
      : null;
  }
  // One of its people who isn't this owner: the record, never the owner's
  // page. A co-owner opens it under their own handle instead.
  const role = roleOf(project, viewerUid);
  if (!role || role === "owner") {
    return null;
  }
  const view = compose(
    await readProjectParts(db, project),
    loaded.builder.handle,
    true,
    now,
  );
  return view
    ? {
        builder: ownerOnly(loaded.builder),
        project: view,
        isOwner: false,
        role,
        canDelete: false,
      }
    : null;
}

/**
 * One project opened by the link its owner sent. The reader sees what a
 * visitor would (shown sources, published lines, what sources said), never
 * the owner's controls. Null once the link is turned off or the project is
 * gone, and for any account that can't sign in.
 */
export async function readSharedProject(
  db: Firestore,
  link: { readonly projectId: string; readonly ownerUid: string },
  now: Date = new Date(),
): Promise<ProjectPage | null> {
  const [stored, projectSnap] = await Promise.all([
    readStoredBuilder(db, link.ownerUid),
    projectRef(db, link.projectId).get(),
  ]);
  const loaded = stored ? toBuilder(link.ownerUid, stored) : null;
  const project = projectSnap.exists ? parseProject(projectSnap.data()) : null;
  if (!loaded || !project || project.members[loaded.uid] !== "owner") {
    return null;
  }
  const view = compose(
    await readProjectParts(db, project),
    loaded.builder.handle,
    false,
    now,
    true,
  );
  return view
    ? {
        builder: loaded.builder,
        project: view,
        isOwner: false,
        role: null,
        canDelete: false,
      }
    : null;
}
