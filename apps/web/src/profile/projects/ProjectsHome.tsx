"use client";

import "@xyflow/react/dist/style.css";

import {
  Background,
  BackgroundVariant,
  Handle,
  Position,
  ReactFlow,
  useNodesState,
  type Edge,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from "@xyflow/react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import { z } from "zod";

import {
  NightInspector,
  NightPoster,
  SpotsPane,
  useNights,
  type Night,
} from "./eventFrame";
import {
  draftFrame,
  FrameBody,
  failed,
  projectFrame,
  type Draft,
  type FrameModel,
} from "./frame";
import { useLeaving } from "./leaving";
import { parseNight } from "./nights";
import {
  DraftInspector,
  ImportPanel,
  ProjectInspector,
  WAYS,
  type Way,
} from "./panes";
import styles from "./projects.module.css";

import { Link } from "@/components/common/Link";
import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Mark } from "@/components/ui/Mark";
import { CalendarPlus } from "@/icons";
import { cn } from "@/lib/utils";
import { ensureOwnBuilder } from "@/profile/ensureBuilder";
import {
  looksLikeAddress,
  type DoorCheck,
  type Floor,
} from "@/profile/projectsHomeContracts";
import {
  addRepository,
  keepYourProject,
  readYourProjects,
  type YourProjects,
} from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import { useAuthStore } from "@/stores/authStore";

/*
 * Your projects, as a canvas: every project is a frame on one dotted ground,
 * the agents that worked on it sit on it as named cursors, what is open in
 * Buffalo sits beside them as notes, and the question is the bar along the
 * bottom. Whatever is selected opens in the inspector on the right.
 */

type Yours =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly value: YourProjects | null }
  | { readonly status: "failed"; readonly error: string };

/** Under this width the canvas becomes a stack and the inspector folds in. */
const NARROW = "(max-width: 899px)";

type FrameNode = Node<
  { readonly frame: FrameModel; readonly onPaste: () => void },
  "frame"
>;
type NoteNode = Node<
  { readonly floor: Floor; readonly which: "money" | "rooms" },
  "note"
>;
type GhostNode = Node<{ readonly panel: ReactNode }, "ghost">;
type NightNode = Node<{ readonly poster: ReactNode }, "night">;
type CanvasNode = FrameNode | NoteNode | GhostNode | NightNode;

const nodeTypes = {
  frame: FrameView,
  note: NoteView,
  ghost: GhostView,
  night: NightView,
};

function subscribeNarrow(onChange: () => void): () => void {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Whether the window is too narrow for a canvas; false on the server. */
function useNarrow(): boolean {
  return useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

const PLACES_KEY = "projects.canvas.places";

/** Where this viewer last left each frame; a convenience, never required. */
const placesSchema = z
  .record(z.string(), z.object({ x: z.number(), y: z.number() }))
  .catch({});

function readPlaces(): Record<string, { x: number; y: number }> {
  try {
    return placesSchema.parse(
      JSON.parse(window.localStorage.getItem(PLACES_KEY) ?? "{}"),
    );
  } catch {
    return {};
  }
}

function savePlaces(nodes: readonly CanvasNode[]): void {
  try {
    window.localStorage.setItem(
      PLACES_KEY,
      JSON.stringify(
        Object.fromEntries(nodes.map((node) => [node.id, node.position])),
      ),
    );
  } catch {
    // Private windows and blocked storage just start from the default layout.
  }
}

export function ProjectsHome({
  floor,
  start,
  keep,
  add,
  check,
}: {
  floor: Floor;
  /** Back from GitHub sign-in: open the import on its repositories. */
  add: string;
  /** Typed somewhere else (/check, a link): run it as if typed here. */
  start: string;
  /** Typed before signing in with GitHub: keep it now. */
  keep: string;
  check: (address: string) => Promise<DoorCheck>;
}) {
  const router = useRouter();
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const displayName = useAuthStore((state) => state.user?.displayName ?? "");
  const initialized = useAuthStore((state) => state.initialized);
  const narrow = useNarrow();
  const [said, setSaid] = useState(start);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [yours, setYours] = useState<Yours>({ status: "loading" });
  const [keeping, setKeeping] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  /** The project whose Next was tapped: its inspector opens on Add a source. */
  const [attachFor, setAttachFor] = useState<string | null>(null);
  const [way, setWay] = useState<Way | null>(
    add === "github" ? "github" : null,
  );
  const ran = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const nights = useNights(uid, displayName);
  const hostNight = nights.add;

  const load = useCallback(async () => {
    const token = await ownerToken();
    let result = await readYourProjects(token);
    // A new account may not have its Builder yet: make it, then read again.
    if ((!result.ok || result.value === null) && (await ensureOwnBuilder())) {
      result = await readYourProjects(await ownerToken());
    }
    setYours(
      result.ok
        ? { status: "ready", value: result.value }
        : { status: "failed", error: result.error },
    );
    return result.ok ? result.value : null;
  }, []);

  const keepIt = useCallback(
    async (text: string) => {
      setKeeping(true);
      try {
        const kept = await keepYourProject(await ownerToken(), text);
        if (!kept.ok) {
          failed(kept.error);
          return;
        }
        setChosen(kept.value.projectId);
        setDraft(null);
        setSaid("");
        say({
          look: "toast",
          text: "Kept. Only you see it.",
          irreversible: true,
        });
        await load();
      } catch (error) {
        failed(error instanceof Error ? error.message : "Couldn’t keep it.");
      } finally {
        setKeeping(false);
      }
    },
    [load],
  );

  const run = useCallback(
    async (text: string) => {
      const words = text.trim();
      if (words.length < 3) {
        return;
      }
      // "Demo night Thu 7pm at 469 Franklin" is a night, not a project.
      const night = parseNight(words);
      if (night) {
        setWay(null);
        setChosen(hostNight(night));
        setSaid("");
        return;
      }
      if (uid) {
        await keepIt(words);
        return;
      }
      setChosen("draft");
      setSaid("");
      if (!looksLikeAddress(words)) {
        setDraft({ kind: "idea", said: words });
        return;
      }
      setDraft({ kind: "address", said: words, check: null });
      const read = await check(words).catch(
        (): DoorCheck => ({
          status: "refused",
          message: "That didn’t read. Try again in a minute.",
        }),
      );
      setDraft((now) =>
        now?.said === words
          ? { kind: "address", said: words, check: read }
          : now,
      );
    },
    [uid, keepIt, check, hostNight],
  );

  /** A repository or site address, read right away into a private project. */
  const addAddress = useCallback(
    async (address: string) => {
      const words = address.trim();
      if (!uid) {
        setWay(null);
        await run(words);
        return;
      }
      const added = await addRepository(await ownerToken(), words).catch(
        () => ({
          ok: false as const,
          error: "Couldn’t add it.",
        }),
      );
      if (!added.ok) {
        failed(added.error);
        return;
      }
      say({
        look: "toast",
        text: "Added. Only you see it.",
        irreversible: true,
      });
      setWay(null);
      setChosen(added.value.projectId);
      await load();
    },
    [uid, run, load],
  );

  const pickWay = useCallback((next: Way) => {
    if (next === "idea") {
      setWay(null);
      field.current?.focus();
      return;
    }
    setWay(next);
  }, []);

  useEffect(() => {
    if (!initialized) {
      return;
    }
    if (!uid) {
      setYours({ status: "ready", value: null });
    } else {
      void load().catch(() =>
        setYours({ status: "failed", error: "Your projects didn’t load." }),
      );
    }
    if (ran.current) {
      return;
    }
    ran.current = true;
    if (uid && keep) {
      void keepIt(keep).then(() => router.replace("/projects"));
    } else if (start) {
      void run(start);
    }
  }, [initialized, uid, keep, start, load, keepIt, run, router]);

  // "/" puts the cursor in the bar from anywhere on the canvas.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing =
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName));
      if (event.key === "/" && !typing) {
        event.preventDefault();
        field.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(said);
  };

  const leaving = useLeaving();
  const projects = useMemo(
    () =>
      yours.status === "ready" && yours.value
        ? yours.value.projects.filter((item) => !leaving.has(item.project.id))
        : [],
    [yours, leaving],
  );
  const frames = useMemo(() => {
    const kept = projects.map((item, index) => {
      const frame = projectFrame(item, index);
      const spot = nights.spots.find((each) => each.projectId === frame.id);
      return spot
        ? {
            ...frame,
            kicker: `${frame.kicker} · spot ${String(spot.position).padStart(2, "0")} ${spot.about}`,
          }
        : frame;
    });
    return draft &&
      !(draft.kind === "address" && draft.check?.status === "refused")
      ? [draftFrame(draft, kept.length), ...kept]
      : kept;
  }, [projects, draft, nights.spots]);
  const selectedNight =
    nights.nights.find((night) => night.id === chosen) ?? null;
  const selected = selectedNight
    ? null
    : (frames.find((frame) => frame.id === chosen) ??
      frames[0] ??
      nights.nights[0] ??
      null);
  const refused =
    draft?.kind === "address" && draft.check?.status === "refused"
      ? draft.check.message
      : null;
  const pasteFor = useCallback((id: string) => {
    setWay(null);
    setChosen(id);
    setAttachFor(id);
  }, []);
  const reload = useCallback(() => void load(), [load]);

  // Nothing kept yet: the first frame holds the ways in, and no inspector.
  const solo = frames.length === 0 && nights.nights.length === 0;
  const owned = projects.map((item) => ({
    id: item.project.id,
    name: item.project.name,
  }));
  const nightNumber = (night: Night) =>
    `E-${String(nights.nights.indexOf(night) + 1).padStart(2, "0")}`;
  const poster = (night: Night) => (
    <NightPoster
      night={night}
      number={nightNumber(night)}
      signedIn={Boolean(uid)}
      sending={nights.sending === night.id}
      onChange={(patch) => nights.change(night.id, patch)}
      onSend={() =>
        night.kind === "draft"
          ? void nights.send(night.draft).then((eventId) => {
              if (eventId) {
                setChosen(eventId);
              }
            })
          : undefined
      }
      onDiscard={() => nights.discard(night.id)}
    />
  );
  const nightPanes = (night: Night) => (
    <NightInspector
      night={night}
      number={nightNumber(night)}
      projects={owned}
      onChange={(patch) => nights.change(night.id, patch)}
    />
  );
  const spotsFor = (id: string) => {
    const project = owned.find((each) => each.id === id);
    return project ? (
      <SpotsPane
        project={project}
        open={nights.open}
        spots={nights.spots}
        hosting={nights.nights.flatMap((night) =>
          night.kind === "request" && night.request.projectId === id
            ? [night.request]
            : [],
        )}
        imported={floor.events}
        onTaken={() => void nights.reload()}
      />
    ) : null;
  };
  const importing = way !== null || solo;
  const importPanel = (
    <ImportPanel
      signedIn={Boolean(uid)}
      ready={yours.status === "ready"}
      focus={way}
      onAddress={addAddress}
      onClose={solo ? null : () => setWay(null)}
      bare={solo}
    />
  );
  const inspector = importing ? (
    importPanel
  ) : selectedNight ? (
    nightPanes(selectedNight)
  ) : selected && "kind" in selected ? (
    nightPanes(selected)
  ) : selected ? (
    selected.draft && draft ? (
      <DraftInspector draft={draft} onClear={() => setDraft(null)} />
    ) : (
      <ProjectInspector
        item={projects.find((item) => item.project.id === selected.id) ?? null}
        frame={selected}
        mcpUrl={floor.mcpUrl}
        attaching={attachFor === selected.id}
        onAdded={reload}
        extra={spotsFor(selected.id)}
      />
    )
  ) : null;

  return (
    <main className={styles["page"]} data-solo={solo ? "" : undefined}>
      <h1 className={styles["hidden"]}>Your projects</h1>
      <div className={styles["hud"]}>
        <span className={styles["chip"]}>
          <b>Your projects</b>
          <span>
            {projects.length === 0
              ? "Only you see this canvas"
              : `${projects.length} · only you see them`}
          </span>
        </span>
        {yours.status === "failed" ? (
          <span className={styles["chip"]} role="status">
            {yours.error}{" "}
            <Button variant="link" size="xs" onClick={() => void load()}>
              Try again
            </Button>
          </span>
        ) : null}
      </div>

      {narrow ? (
        <div className={styles["stack"]}>
          {importing ? (
            <div className={styles["stackItem"]}>{importPanel}</div>
          ) : null}
          {nights.nights.map((night) => (
            <div key={night.id} className={styles["stackItem"]}>
              {poster(night)}
              <div className={styles["folded"]}>{nightPanes(night)}</div>
            </div>
          ))}
          {frames.map((frame) => (
            <div key={frame.id} className={styles["stackItem"]}>
              <FrameBody frame={frame} onPaste={() => pasteFor(frame.id)} />
              <div className={styles["folded"]}>
                {frame.draft && draft ? (
                  <DraftInspector
                    draft={draft}
                    onClear={() => setDraft(null)}
                  />
                ) : (
                  <ProjectInspector
                    item={
                      projects.find((item) => item.project.id === frame.id) ??
                      null
                    }
                    frame={frame}
                    mcpUrl={floor.mcpUrl}
                    attaching={attachFor === frame.id}
                    onAdded={reload}
                    extra={spotsFor(frame.id)}
                  />
                )}
              </div>
            </div>
          ))}
          <NoteBody floor={floor} which="money" />
          <NoteBody floor={floor} which="rooms" />
        </div>
      ) : (
        <div className={cn(styles["canvas"], solo && styles["solo"])}>
          <Canvas
            frames={frames}
            nights={nights.nights.map((night) => ({
              id: night.id,
              poster: poster(night),
            }))}
            links={nights.spots.flatMap((spot) =>
              nights.nights.some((night) => night.id === spot.eventId)
                ? [{ project: spot.projectId, night: spot.eventId }]
                : [],
            )}
            floor={floor}
            selectedId={selectedNight?.id ?? selected?.id ?? null}
            onSelect={(id) => {
              setWay(null);
              setChosen(id);
            }}
            onPaste={pasteFor}
            ghost={importPanel}
          />
          {solo ? null : (
            <aside className={styles["inspector"]} aria-label="Selected">
              {inspector}
            </aside>
          )}
        </div>
      )}

      <form className={styles["dock"]} onSubmit={submit}>
        {frames.length > 0 || nights.nights.length > 0 ? (
          <div className={styles["ways"]} role="group" aria-label="Ways in">
            <span className={styles["waysLabel"]}>Add from</span>
            {WAYS.filter((item) => item.way !== "idea").map((item) => (
              <Button
                key={item.way}
                type="button"
                variant={way === item.way ? "secondary" : "ghost"}
                size="xs"
                aria-pressed={way === item.way}
                aria-label={item.label}
                onClick={() => pickWay(item.way)}
              >
                {item.icon}
                {item.short}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                setWay(null);
                setChosen(hostNight());
              }}
            >
              <CalendarPlus aria-hidden="true" />
              Host a night
            </Button>
          </div>
        ) : null}
        <Input
          ref={field}
          name="said"
          value={said}
          onChange={(event) => setSaid(event.target.value)}
          aria-label="What are you building or hosting? An idea, a link to what you made, or a night"
          placeholder="What are you building, or hosting? “Demo night Thu 7pm at 469 Franklin”"
          maxLength={500}
          autoComplete="off"
        />
        <kbd className={styles["kbd"]}>/</kbd>
        <Button type="submit" size="sm" disabled={keeping}>
          {uid ? "Add" : "Start"}
        </Button>
      </form>
      {refused ? (
        <p className={styles["refused"]} role="status">
          {refused}{" "}
          <Button variant="link" size="xs" onClick={() => setDraft(null)}>
            Clear
          </Button>
        </p>
      ) : null}
    </main>
  );
}

/** The canvas itself: frames down the left, Buffalo's notes beside them. */
function Canvas({
  frames,
  nights,
  links,
  floor,
  selectedId,
  onSelect,
  onPaste,
  ghost,
}: {
  frames: readonly FrameModel[];
  /** Nights this person hosts, as posters to the right of the projects. */
  nights: readonly { readonly id: string; readonly poster: ReactNode }[];
  /** A project holding a spot on one of those nights: a line between them. */
  links: readonly { readonly project: string; readonly night: string }[];
  floor: Floor;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onPaste: (id: string) => void;
  /** The ways in, drawn inside the empty canvas's first frame. */
  ghost: ReactNode;
}) {
  const router = useRouter();
  const [nodes, setNodes, onNodesChange] = useNodesState<CanvasNode>([]);
  const [flow, setFlow] = useState<ReactFlowInstance<CanvasNode> | null>(null);
  // A night or a project arriving after the first paint is brought into view.
  const count = frames.length + nights.length;
  useEffect(() => {
    if (!flow || count === 0) {
      return;
    }
    const timer = window.setTimeout(
      () =>
        void flow.fitView({
          padding: 40,
          minZoom: 0.6,
          maxZoom: 1,
          duration: 200,
        }),
      60,
    );
    return () => window.clearTimeout(timer);
  }, [flow, count]);

  useEffect(() => {
    setNodes((now) => {
      const places = { ...readPlaces(), ...placesOf(now) };
      let y = 0;
      const framed: CanvasNode[] = frames.map((frame) => {
        const node: FrameNode = {
          id: frame.id,
          type: "frame",
          position: places[frame.id] ?? { x: 0, y },
          data: { frame, onPaste: () => onPaste(frame.id) },
          selected: frame.id === selectedId,
          dragHandle: `.${styles["label"]}`,
        };
        y += 300;
        return node;
      });
      if (frames.length === 0) {
        framed.push({
          id: "ghost",
          type: "ghost",
          position: { x: 0, y: 0 },
          data: { panel: ghost },
          draggable: false,
          selectable: false,
        });
      }
      const posters: CanvasNode[] = nights.map((night, index) => ({
        id: night.id,
        type: "night",
        position: places[night.id] ?? { x: 620, y: index * 760 },
        data: { poster: night.poster },
        selected: night.id === selectedId,
        dragHandle: `.${styles["label"]}`,
      }));
      // With nights to the right, Buffalo's notes go under the projects.
      const below = Math.max(y, frames.length === 0 ? 0 : 300);
      const notes: CanvasNode[] = (["money", "rooms"] as const).map(
        (which, index) => ({
          id: which,
          type: "note",
          position:
            readPlaces()[which] ??
            (nights.length > 0
              ? { x: index * 300, y: below + 40 }
              : { x: 750, y: index * 230 }),
          data: { floor, which },
          selectable: false,
          dragHandle: `.${styles["noteLabel"]}`,
        }),
      );
      return [...framed, ...posters, ...notes];
    });
  }, [frames, nights, floor, selectedId, onPaste, ghost, setNodes]);

  const edges = useMemo<Edge[]>(
    () =>
      links.map((link) => ({
        id: `${link.project}->${link.night}`,
        source: link.project,
        target: link.night,
        label: "takes a spot",
        className: styles["spotLine"],
        labelClassName: styles["spotLabel"],
        labelBgPadding: [6, 2],
        selectable: false,
      })),
    [links],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onInit={setFlow}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onNodeClick={(_, node) => {
        if (node.type === "frame" || node.type === "night") {
          onSelect(node.id);
        }
      }}
      onNodeDoubleClick={(_, node) => {
        const href = frames.find((frame) => frame.id === node.id)?.href;
        if (href) {
          router.push(href);
        }
      }}
      zoomOnDoubleClick={false}
      onNodeDragStop={() => savePlaces(nodes)}
      nodesConnectable={false}
      fitView
      fitViewOptions={{ padding: 40, minZoom: 0.75, maxZoom: 1 }}
      minZoom={0.4}
      maxZoom={1.5}
      attributionPosition="bottom-left"
    >
      <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
    </ReactFlow>
  );
}

function placesOf(
  nodes: readonly CanvasNode[],
): Record<string, { x: number; y: number }> {
  return Object.fromEntries(nodes.map((node) => [node.id, node.position]));
}

function FrameView({ data, selected }: NodeProps<FrameNode>) {
  return (
    <div
      className={styles["frameNode"]}
      data-selected={selected ? "" : undefined}
    >
      <FrameBody frame={data.frame} onPaste={data.onPaste} />
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={false}
        className={styles["port"]}
      />
    </div>
  );
}

function NightView({ data, selected }: NodeProps<NightNode>) {
  return (
    <div
      className={styles["frameNode"]}
      data-selected={selected ? "" : undefined}
      data-night=""
    >
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={false}
        className={styles["port"]}
      />
      {data.poster}
    </div>
  );
}

function NoteView({ data }: NodeProps<NoteNode>) {
  return <NoteBody floor={data.floor} which={data.which} />;
}

/** What is open in Buffalo to every project: money or rooms, dates down the right. */
function NoteBody({
  floor,
  which,
}: {
  floor: Floor;
  which: "money" | "rooms";
}) {
  if (which === "money") {
    return (
      <section className={styles["note"]} aria-label="Money open now">
        <p className={styles["noteLabel"]}>
          Money open now · {floor.programCount}
        </p>
        <ul>
          {floor.programs.map((program) => (
            <li key={program.id}>
              <Mark name={program.organizer} src={program.mark} size="sm" />
              <Link
                href={program.path}
                className={cn("nodrag", styles["noteName"])}
              >
                {program.name}
              </Link>
              <span className={styles["figure"]}>{program.when}</span>
            </li>
          ))}
        </ul>
        <Link href="/funding" className={cn("nodrag", styles["more"])}>
          All {floor.programCount} programs
        </Link>
      </section>
    );
  }
  return (
    <section className={styles["note"]} aria-label="Rooms coming up">
      <p className={styles["noteLabel"]}>Rooms coming up</p>
      <ul>
        {floor.events.map((event) => (
          <li key={event.id}>
            <span className={styles["day"]}>{weekday(event.date)}</span>
            <Link
              href={event.path}
              className={cn("nodrag", styles["noteName"])}
            >
              {event.name}
            </Link>
            <span className={styles["figure"]}>{dayDate(event.date)}</span>
          </li>
        ))}
      </ul>
      <Link href="/tuesdays" className={cn("nodrag", styles["more"])}>
        Tuesday nights
      </Link>
    </section>
  );
}

/**
 * Where the first project lands, before there is one: the frame itself holds
 * every way in, so the empty canvas has one place to act, not two.
 */
function GhostView({ data }: NodeProps<GhostNode>) {
  return (
    <div className={styles["ghost"]}>
      <p className={styles["label"]}>
        <b>Your first project</b>
        <span>P-01 · lands here</span>
      </p>
      <div className={cn("nodrag nowheel", styles["ghostBody"])}>
        <p className={styles["ghostTitle"]}>Bring in what you’re building</p>
        {data.panel}
      </div>
    </div>
  );
}

/** "Wed" for an event day. */
function weekday(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
}

/** "Dec 9" for an event day. */
function dayDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
