"use client";

import "@xyflow/react/dist/style.css";

import {
  Background,
  BackgroundVariant,
  ReactFlow,
  useNodesState,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import { z } from "zod";

import {
  draftFrame,
  FrameBody,
  failed,
  projectFrame,
  type Draft,
  type FrameModel,
} from "./frame";
import { takeKeepHandoff } from "./keepHandoff";
import { useLeaving } from "./leaving";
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
  {
    readonly frame: FrameModel;
    readonly onPaste: () => void;
    /** New since the canvas first drew: it lands instead of just appearing. */
    readonly arriving: boolean;
  },
  "frame"
>;
type NoteNode = Node<
  { readonly floor: Floor; readonly which: "money" | "rooms" },
  "note"
>;
type GhostNode = Node<{ readonly panel: ReactNode }, "ghost">;
type CanvasNode = FrameNode | NoteNode | GhostNode;

const nodeTypes = { frame: FrameView, note: NoteView, ghost: GhostView };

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
  /** Typed before signing in with GitHub: kept now only after that handoff. */
  keep: string;
  check: (address: string) => Promise<DoorCheck>;
}) {
  const router = useRouter();
  const uid = useAuthStore((state) => state.user?.uid ?? null);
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
    [uid, keepIt, check],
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
      if (takeKeepHandoff(keep)) {
        void keepIt(keep).then(() => router.replace("/projects"));
      } else {
        // A link someone sent: put the words in the bar and let them choose.
        setSaid(keep);
        router.replace("/projects");
        field.current?.focus();
        say({
          look: "toast",
          text: "Press Add to keep it as your project.",
          irreversible: true,
        });
      }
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
    const kept = projects.map((item, index) => projectFrame(item, index));
    return draft &&
      !(draft.kind === "address" && draft.check?.status === "refused")
      ? [draftFrame(draft, kept.length), ...kept]
      : kept;
  }, [projects, draft]);
  const arriving = useArriving(
    frames.map((frame) => frame.id),
    yours.status === "ready",
  );
  const selected =
    frames.find((frame) => frame.id === chosen) ?? frames[0] ?? null;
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
  // Still reading is not empty: no "first project" flash before yours arrive.
  const reading = yours.status === "loading" && frames.length === 0;
  const solo = frames.length === 0 && !reading;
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
              ? "Only you see your projects"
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
          {reading ? (
            <p className={styles["quiet"]} role="status">
              Opening your projects…
            </p>
          ) : null}
          {frames.map((frame) => (
            <div
              key={frame.id}
              className={styles["stackItem"]}
              data-arriving={arriving.has(frame.id) ? "" : undefined}
            >
              <FrameBody frame={frame} onPaste={() => pasteFor(frame.id)} />
              <details
                className={styles["folded"]}
                // One project, a draft, or the one whose Next was tapped: open.
                open={
                  frames.length === 1 ||
                  frame.draft ||
                  attachFor === frame.id ||
                  undefined
                }
              >
                <summary className={styles["foldedSummary"]}>
                  Sources, people and agents
                </summary>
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
                  />
                )}
              </details>
            </div>
          ))}
          <NoteBody floor={floor} which="money" />
          <NoteBody floor={floor} which="rooms" />
        </div>
      ) : (
        <div className={cn(styles["canvas"], solo && styles["solo"])}>
          <Canvas
            // The inspector takes a column once a project exists: fit again.
            key={solo ? "solo" : "frames"}
            frames={frames}
            floor={floor}
            selectedId={selected?.id ?? null}
            onSelect={(id) => {
              setWay(null);
              setChosen(id);
            }}
            onPaste={pasteFor}
            ghost={reading ? null : importPanel}
            arriving={arriving}
          />
          {solo || reading ? null : (
            <aside className={styles["inspector"]} aria-label="Selected">
              {inspector}
            </aside>
          )}
        </div>
      )}

      <form className={styles["dock"]} onSubmit={submit}>
        {frames.length > 0 ? (
          <div
            className={styles["ways"]}
            role="group"
            aria-label="Add a project"
          >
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
          </div>
        ) : null}
        <Input
          ref={field}
          name="said"
          value={said}
          onChange={(event) => setSaid(event.target.value)}
          aria-label="What are you building? An idea in a sentence, or a link to what you made"
          placeholder="What are you building? An idea, or a link to what you made"
          // The shell gives ⌘K to this field instead of opening its palette.
          data-shell-bar=""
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
/**
 * The frames that are new since the canvas last drew: a draft you just
 * typed, or the project you just kept. Everything there on arrival is not.
 * Read before paint, so a new frame never shows once before it lands.
 */
function useArriving(
  ids: readonly string[],
  ready: boolean,
): ReadonlySet<string> {
  const known = useRef<Set<string> | null>(null);
  const [arriving, setArriving] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const key = ids.join(" ");
  useLayoutEffect(() => {
    if (!ready) {
      return;
    }
    const seen = known.current;
    if (seen === null) {
      known.current = new Set(key.split(" ").filter(Boolean));
      return;
    }
    const now = key.split(" ").filter(Boolean);
    const fresh = now.filter((id) => !seen.has(id));
    // What's on the canvas now is what the next change is measured from, so
    // a draft cleared and typed again lands again.
    known.current = new Set(now);
    if (fresh.length > 0) {
      setArriving(new Set(fresh));
    }
  }, [key, ready]);
  return arriving;
}

function Canvas({
  frames,
  floor,
  selectedId,
  onSelect,
  onPaste,
  ghost,
  arriving,
}: {
  frames: readonly FrameModel[];
  /** Frames new since the canvas first drew. */
  arriving: ReadonlySet<string>;
  floor: Floor;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onPaste: (id: string) => void;
  /** The ways in, drawn inside the empty canvas's first frame. */
  ghost: ReactNode;
}) {
  const router = useRouter();
  const [nodes, setNodes, onNodesChange] = useNodesState<CanvasNode>([]);

  useEffect(() => {
    setNodes((now) => {
      const places = { ...readPlaces(), ...placesOf(now) };
      let y = 0;
      const framed: CanvasNode[] = frames.map((frame) => {
        const node: FrameNode = {
          id: frame.id,
          type: "frame",
          position: places[frame.id] ?? { x: 0, y },
          data: {
            frame,
            onPaste: () => onPaste(frame.id),
            arriving: arriving.has(frame.id),
          },
          selected: frame.id === selectedId,
          dragHandle: `.${styles["label"]}`,
        };
        y += 300;
        return node;
      });
      if (frames.length === 0 && ghost) {
        framed.push({
          id: "ghost",
          type: "ghost",
          position: { x: 0, y: 0 },
          data: { panel: ghost },
          draggable: false,
          selectable: false,
        });
      }
      const notes: CanvasNode[] = (["money", "rooms"] as const).map(
        (which, index) => ({
          id: which,
          type: "note",
          position: places[which] ?? { x: 750, y: index * 230 },
          data: { floor, which },
          selectable: false,
          dragHandle: `.${styles["noteLabel"]}`,
        }),
      );
      return [...framed, ...notes];
    });
  }, [frames, floor, selectedId, onPaste, ghost, arriving, setNodes]);

  return (
    <ReactFlow
      nodes={nodes}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onNodeClick={(_, node) => {
        if (node.type === "frame") {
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
      // The render's nodes can trail the drop by a frame: take the dropped
      // nodes' own positions over them.
      onNodeDragStop={(_, __, dropped) =>
        savePlaces(
          nodes.map(
            (node) => dropped.find((each) => each.id === node.id) ?? node,
          ),
        )
      }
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
      data-arriving={data.arriving ? "" : undefined}
    >
      <FrameBody frame={data.frame} onPaste={data.onPaste} />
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
      <section className={styles["note"]} aria-label="Funding open now">
        <p className={styles["noteLabel"]}>
          Funding open now · {floor.programCount}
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
    <section className={styles["note"]} aria-label="Events coming up">
      <p className={styles["noteLabel"]}>Events coming up</p>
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
