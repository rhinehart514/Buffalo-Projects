import {
  EVENT_KIND_RULES,
  recordEventSchema,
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

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { foldState, publicView, sourceStandsBehind } from "./core";
import { readProjectFacts, type SourceFacts } from "./store";

import {
  BuilderHydrationError,
  hydrateBuilderDocument,
} from "@/domain/builderHydration";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";

/**
 * The one read layer for builder and project pages, their JSON, share images,
 * badges, the sitemap and the public MCP. Everything comes from the record:
 * the builder document for the person, the project record for their work.
 *
 * Anyone but the owner sees a public builder's public projects and only the
 * lines the owner published (core.ts `publicView`). The owner sees every
 * project and every line, with `isOwner: true`. Email, members, loops and
 * agent work never leave this module.
 */

export type { RecordStage as PublicStage };

/** How a Stage reads to people: on pages, share images and badges. */
export const STAGE_WORDS: Readonly<Record<RecordStage, string>> = {
  idea: "Idea",
  building: "Building",
  live: "Live",
  used: "Used",
  paid: "Paid",
};

export interface PublicSource {
  readonly kind: SourceKind;
  readonly label: string;
  readonly url: string | null;
}

/** Where a line or fact came from, and when the record read it. */
export interface LineSource {
  readonly kind: SourceKind;
  readonly label: string;
}

/** One dated thing that happened on a project. */
export interface PublicLine {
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
export interface PublicFact {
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
}

export interface BuilderCard {
  readonly handle: string;
  readonly name: string;
  readonly bio: string | null;
  readonly avatarUrl: string | null;
  readonly path: string;
  readonly lastSourcedAt: string | null;
  readonly projects: readonly ProjectCard[];
}

const LINES = 60;
const RECENT_EVENTS = 200;
const DIRECTORY_SCAN = 500;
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

function https(value: string | undefined): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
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

const indexSchema = z.object({
  uid: z.string().min(1),
  retiredAt: z.unknown().optional(),
});

async function loadBuilder(
  db: Firestore,
  handle: string,
): Promise<LoadedBuilder | BuilderMoved | null> {
  const index = await db.collection("handleIndex").doc(handle).get();
  if (index.exists) {
    const entry = indexSchema.safeParse(index.data());
    if (!entry.success) {
      return null;
    }
    const snap = await db.collection("builders").doc(entry.data.uid).get();
    if (!snap.exists) {
      return null;
    }
    const loaded = toBuilder(snap.id, snap.data());
    if (!loaded) {
      return null;
    }
    if (loaded.builder.handle !== handle) {
      // A retired handle answers only with where its owner went.
      return entry.data.retiredAt !== undefined && entry.data.retiredAt !== null
        ? { movedTo: loaded.builder.handle }
        : null;
    }
    return loaded;
  }
  // Builders from before handleIndex: one unambiguous owner, or nobody.
  const legacy = await db
    .collection("builders")
    .where("handle", "==", handle)
    .limit(2)
    .get();
  const only = legacy.docs.length === 1 ? legacy.docs[0] : undefined;
  return only ? toBuilder(only.id, only.data()) : null;
}

/** May this reader see this builder at all? */
function builderVisible(loaded: LoadedBuilder, viewerUid: string | null) {
  if (viewerUid !== null && viewerUid === loaded.uid) {
    return true;
  }
  return publicProfilesOpen() && loaded.privacy === "public";
}

/* ---------- projects ---------- */

interface ProjectParts {
  readonly project: RecordProject;
  readonly sources: readonly RecordSource[];
  readonly events: readonly RecordEvent[];
  /** What each repository or site said in words when it was last read. */
  readonly sourceFacts: readonly SourceFacts[];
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
    const parsed = recordEventSchema.safeParse(d.data());
    return parsed.success ? [parsed.data] : [];
  });
  const seen = new Set(recentEvents.map((e) => e.id));
  const latestEvents = latest.docs.flatMap((d) => {
    const parsed = recordEventSchema.safeParse(d.data());
    return parsed.success && !seen.has(parsed.data.id) ? [parsed.data] : [];
  });
  return {
    project,
    sources: sources.docs.flatMap((d) => {
      const parsed = recordSourceSchema.safeParse(d.data());
      return parsed.success ? [parsed.data] : [];
    }),
    events: [...recentEvents, ...latestEvents],
    sourceFacts,
  };
}

function parseProject(data: DocumentData | undefined): RecordProject | null {
  const parsed = recordProjectSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

function isOwnerOf(project: RecordProject, uid: string | null): boolean {
  return uid !== null && project.members[uid] === "owner";
}

/** Any source-written event's data may carry the picture the source showed. */
const pictureDataSchema = z.looseObject({ picture: z.string().max(2048) });

function pictureOf(
  events: readonly RecordEvent[],
  sourceById: ReadonlyMap<string, RecordSource>,
): string | null {
  // A picture is what a source showed about itself (og:image, a README image):
  // only an event the source's own adapter wrote carries one.
  const newest = [...events]
    .filter(
      (e) =>
        sourceStandsBehind(e, sourceById.get(e.sourceId ?? "") ?? null) !==
        null,
    )
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  for (const event of newest) {
    const picture = pictureDataSchema.safeParse(event.data).data?.picture;
    const url = https(picture);
    if (url) {
      return url;
    }
  }
  return null;
}

const factDataSchema = z.object({
  name: z.string().min(1),
  value: z.union([z.number(), z.string()]),
  unit: z.string().optional(),
});

function compose(
  parts: ProjectParts,
  handle: string,
  owner: boolean,
  now: Date,
  /** Opened by a link its owner sent: readable without being public. */
  viaLink = false,
): ProjectView | null {
  const { project, sources, events, sourceFacts } = parts;
  const state = foldState({ project, sources, events, openLoops: [], now });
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
    const source = lineSource(e);
    return {
      id: e.id,
      at: e.at,
      checkedAt: e.recordedAt,
      url: e.url ?? source?.url ?? null,
      source: source ? { kind: source.kind, label: source.label } : null,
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

  const lastSourcedAt =
    events
      .filter((e) => sourceStandsBehind(e, lineSource(e)) !== null)
      .map((e) => e.at)
      .sort()
      .at(-1) ?? null;
  const shownSources = sources.filter((s) => owner || s.countsPublicly);
  // What a shown source said about itself, read as a whole: public answers,
  // each line kept with the address it came from.
  const readFacts = sourceFacts.flatMap((facts) => {
    const source = sourceById.get(facts.sourceId);
    return source && (owner || source.countsPublicly)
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
  const readPicture =
    readFacts
      .map(({ facts }) => https(facts.picture?.url))
      .find((url) => url !== null) ?? null;
  return {
    id: project.id,
    name: project.name,
    description: project.line,
    stage: state.publicStage,
    picture: pictureOf(events, sourceById) ?? readPicture,
    visibility: project.visibility,
    status: project.status,
    lastSourcedAt,
    path: `/b/${encodeURIComponent(handle)}/${encodeURIComponent(project.id)}`,
    sources: shownSources.map((s) => ({
      kind: s.kind,
      label: s.label,
      url: s.url,
    })),
    facts: [...factsByKey.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
    lines: lines.slice(0, LINES),
  };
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
  const snap = await query.limit(200).get();
  return snap.docs.flatMap((d) => {
    const project = parseProject(d.data());
    // Only projects this builder owns are theirs to show.
    return project && project.members[uid] === "owner" ? [project] : [];
  });
}

function byRecent(a: ProjectView, b: ProjectView) {
  return (
    (b.lastSourcedAt ?? "").localeCompare(a.lastSourcedAt ?? "") ||
    a.name.localeCompare(b.name)
  );
}

/* ---------- reads ---------- */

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
  const loaded = await loadBuilder(db, handle);
  if (!loaded || "movedTo" in loaded || !builderVisible(loaded, viewerUid)) {
    return null;
  }
  const snap = await projectRef(db, projectId).get();
  const project = snap.exists ? parseProject(snap.data()) : null;
  if (!project || project.members[loaded.uid] !== "owner") {
    return null;
  }
  const isOwner = viewerUid === loaded.uid && isOwnerOf(project, viewerUid);
  const view = compose(
    await readProjectParts(db, project),
    loaded.builder.handle,
    isOwner,
    now,
  );
  return view ? { builder: loaded.builder, project: view, isOwner } : null;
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
  const [builderSnap, projectSnap] = await Promise.all([
    db.collection("builders").doc(link.ownerUid).get(),
    projectRef(db, link.projectId).get(),
  ]);
  const loaded = builderSnap.exists
    ? toBuilder(builderSnap.id, builderSnap.data())
    : null;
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
    ? { builder: loaded.builder, project: view, isOwner: false }
    : null;
}

/**
 * Public builders with at least one public project, newest source-backed
 * change first. The cursor is opaque to callers.
 */
export async function listPublicBuilders(
  db: Firestore,
  opts: { limit: number; cursor?: string },
  now: Date = new Date(),
): Promise<{ builders: BuilderCard[]; nextCursor: string | null }> {
  const all = await readPublicDirectory(db, now);
  const offset = Math.max(0, Number.parseInt(opts.cursor ?? "0", 10) || 0);
  const limit = Math.max(1, Math.min(100, Math.floor(opts.limit)));
  const page = all.slice(offset, offset + limit);
  return {
    builders: page,
    nextCursor: offset + limit < all.length ? String(offset + limit) : null,
  };
}

/** Every public builder and their public projects, newest source-backed change first. */
export async function readPublicDirectory(
  db: Firestore,
  now: Date = new Date(),
): Promise<BuilderCard[]> {
  if (!publicProfilesOpen()) {
    return [];
  }
  const snap = await db
    .collection(RECORD_COLLECTIONS.projects)
    .where("visibility", "==", "public")
    .orderBy("updatedAt", "desc")
    .limit(DIRECTORY_SCAN)
    .get();
  const projects = snap.docs.flatMap((d) => {
    const project = parseProject(d.data());
    return project ? [project] : [];
  });
  const ownerIds = [
    ...new Set(
      projects.flatMap((p) =>
        Object.entries(p.members)
          .filter(([, role]) => role === "owner")
          .map(([uid]) => uid),
      ),
    ),
  ];
  if (ownerIds.length === 0) {
    return [];
  }
  const builderSnaps = await db.getAll(
    ...ownerIds.map((uid) => db.collection("builders").doc(uid)),
  );
  const builders = new Map<string, LoadedBuilder>();
  for (const builderSnap of builderSnaps) {
    if (!builderSnap.exists) {
      continue;
    }
    const loaded = toBuilder(builderSnap.id, builderSnap.data());
    if (loaded && loaded.privacy === "public") {
      builders.set(loaded.uid, loaded);
    }
  }
  const cards = new Map<
    string,
    { loaded: LoadedBuilder; projects: ProjectView[] }
  >();
  const queue = projects.filter((p) =>
    Object.entries(p.members).some(
      ([uid, role]) => role === "owner" && builders.has(uid),
    ),
  );
  const worker = async () => {
    for (let project = queue.shift(); project; project = queue.shift()) {
      const parts = await readProjectParts(db, project);
      for (const [uid, role] of Object.entries(project.members)) {
        const loaded = builders.get(uid);
        if (role !== "owner" || !loaded) {
          continue;
        }
        const view = compose(parts, loaded.builder.handle, false, now);
        if (!view) {
          continue;
        }
        const card = cards.get(uid) ?? { loaded, projects: [] };
        card.projects.push(view);
        cards.set(uid, card);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, queue.length) }, worker));
  return [...cards.values()]
    .map(({ loaded, projects: views }): BuilderCard => {
      const sorted = views.sort(byRecent);
      return {
        handle: loaded.builder.handle,
        name: loaded.builder.name,
        bio: loaded.builder.bio,
        avatarUrl: loaded.builder.avatarUrl,
        path: loaded.builder.path,
        lastSourcedAt: sorted[0]?.lastSourcedAt ?? null,
        projects: sorted.map(cardOf),
      };
    })
    .sort(
      (a, b) =>
        (b.lastSourcedAt ?? "").localeCompare(a.lastSourcedAt ?? "") ||
        a.handle.localeCompare(b.handle),
    );
}

/** The card fields of a project view, for lists. */
export function cardOf(view: ProjectView): ProjectCard {
  return {
    id: view.id,
    name: view.name,
    description: view.description,
    stage: view.stage,
    picture: view.picture,
    visibility: view.visibility,
    status: view.status,
    lastSourcedAt: view.lastSourcedAt,
    path: view.path,
  };
}
