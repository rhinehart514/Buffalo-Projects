"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import styles from "./ParticipationModes.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";

type ModeId = "make" | "find" | "join" | "organization";
type Stage = "start" | "research" | "result" | "work";
type WorkState = "ready" | "working" | "stuck" | "finished";

interface ModeDefinition {
  id: ModeId;
  label: string;
  description: string;
  prompt: string;
  inputLabel: string;
  sample: string;
}

interface LocalPath {
  id: string;
  kind: string;
  title: string;
  why: string;
  source: string;
  sourceFact: string;
  uncertainty: string;
  action: string;
}

interface ResultFixture {
  title: string;
  summary: string;
  contextLabel: string;
  interpretation: readonly string[];
  moves: readonly LocalPath[];
  paths: readonly LocalPath[];
  changed: string;
}

interface SavedWork {
  modeId: Exclude<ModeId, "organization">;
  input: string;
  addedIds: readonly string[];
  refreshed: boolean;
  state: WorkState;
}

const PERSONAL_MODES: readonly ModeDefinition[] = [
  {
    id: "make",
    label: "Make something",
    description: "Move a Project, idea, company, or piece of work forward.",
    prompt: "Describe what you are making and where it is stuck.",
    inputLabel: "What are you making, and what would move it forward?",
    sample:
      "I’m building a neighborhood alerting product from Buffalo public data. I need to know who to test it with and which data sources are usable.",
  },
  {
    id: "find",
    label: "Find something",
    description:
      "Find work, people, funding, events, space, tools, or support.",
    prompt: "Say what you are looking for in ordinary language.",
    inputLabel: "What are you looking for?",
    sample:
      "I’m looking for a product role in Buffalo where I can work on software used by real customers.",
  },
  {
    id: "join",
    label: "Join something",
    description:
      "Find a Project, team, room, or cause that needs what you can bring.",
    prompt: "Tell us what you would like to contribute.",
    inputLabel: "What would you like to contribute?",
    sample:
      "I can contribute product design for a few hours each week. I want to help a local team doing practical public-interest work.",
  },
] as const;

const DEFAULT_MODE = PERSONAL_MODES[0]!;

const ORGANIZATION_MODE: ModeDefinition = {
  id: "organization",
  label: "Bring your organization",
  description: "Contribute what your organization offers or needs.",
  prompt:
    "Anyone can suggest a public source. Identity and authority are verified before Buffalo Projects accepts an organization-controlled change.",
  inputLabel: "What does your organization offer or need?",
  sample:
    "We operate a fabrication lab. We want people to find our equipment, current access requirements, and one open technical volunteer need.",
};

const MODES = [...PERSONAL_MODES, ORGANIZATION_MODE] as const;

const MAKE_PATHS: readonly LocalPath[] = [
  {
    id: "make-users",
    kind: "Potential users",
    title: "Test the alert model with three neighborhood groups",
    why: "It tests whether the alerts are understandable before more software is built.",
    source: "Illustrative research path",
    sourceFact:
      "No source-owned fact is asserted here. The live product would identify and verify current groups.",
    uncertainty:
      "Which groups currently want this, and who has authority to invite participation.",
    action: "Prepare a short research note",
  },
  {
    id: "make-data",
    kind: "Data",
    title: "Inspect Buffalo’s official open-data catalog",
    why: "The product depends on feeds that can be used reliably and refreshed over time.",
    source: "Official city source to verify",
    sourceFact:
      "The live product would quote the applicable dataset, update cadence, and terms from its owner.",
    uncertainty:
      "Coverage, latency, historical availability, and whether a more authoritative feed exists.",
    action: "Open the official source",
  },
  {
    id: "make-community",
    kind: "People and Projects",
    title: "Bring a working prototype to a civic-technology group",
    why: "A technically informed local review can expose data and adoption problems quickly.",
    source: "Current group schedule to verify",
    sourceFact:
      "The live product would show a current, source-owned invitation rather than infer that a group is available.",
    uncertainty:
      "The next suitable meeting and whether project reviews are welcome.",
    action: "Check the next suitable session",
  },
  {
    id: "make-space",
    kind: "Space and tools",
    title: "Find a room for five observed prototype tests",
    why: "A neutral, accessible setting may produce better feedback than remote demos.",
    source: "Host requirements to verify",
    sourceFact:
      "The live product would preserve the host’s access, equipment, scheduling, and use rules.",
    uncertainty:
      "Availability, cost, accessibility, and permission for recording notes.",
    action: "Compare source-owned access rules",
  },
];

const FIND_PATHS: readonly LocalPath[] = [
  {
    id: "find-roles",
    kind: "Jobs",
    title: "Compare three current product roles by the work they actually own",
    why: "Titles alone do not reveal whether a role has real product responsibility.",
    source: "Employer openings to verify",
    sourceFact:
      "The live product would quote requirements and application routes from each employer.",
    uncertainty:
      "Closing dates and how much product ownership each team delegates.",
    action: "Compare official openings",
  },
  {
    id: "find-people",
    kind: "People and organizations",
    title: "Identify two local teams whose products match your experience",
    why: "The strongest route may begin with understanding a company, not filtering a job board.",
    source: "Public company evidence to verify",
    sourceFact:
      "The live product would distinguish company facts from Buffalo Projects’ interpretation.",
    uncertainty: "Whether either team is hiring for unlisted work.",
    action: "Inspect the company evidence",
  },
  {
    id: "find-event",
    kind: "Events",
    title:
      "Choose one current event where product teams will actually be present",
    why: "One relevant room is more useful than a long calendar of unrelated events.",
    source: "Host invitation to verify",
    sourceFact:
      "The host owns the date, attendance rules, capacity, and registration decision.",
    uncertainty: "Which employers or practitioners will attend.",
    action: "Open host registration",
  },
  {
    id: "find-training",
    kind: "Training",
    title: "Close the one portfolio signal the strongest roles require",
    why: "A small, specific proof may matter more than another broad course.",
    source: "Program and role requirements to verify",
    sourceFact:
      "The live product would connect a source-owned requirement to a current way to build the evidence.",
    uncertainty: "Whether the program produces a usable work sample.",
    action: "Compare the requirement and program",
  },
];

const JOIN_PATHS: readonly LocalPath[] = [
  {
    id: "join-project",
    kind: "Public Project need",
    title: "Respond to a Project asking for a short product-design review",
    why: "The need is bounded enough to establish fit without an open-ended volunteer commitment.",
    source: "Project Owner request to verify",
    sourceFact:
      "Only an explicit, current request from the Project Owner would appear in the live product.",
    uncertainty: "Timing, review format, and whether the need remains open.",
    action: "Read the owner’s request",
  },
  {
    id: "join-room",
    kind: "Working session",
    title: "Visit one working session where early Projects need product help",
    why: "You can see the work and choose whether a continuing contribution makes sense.",
    source: "Host invitation to verify",
    sourceFact:
      "The host owns the date, place, capacity, access conditions, and participation rules.",
    uncertainty: "Whether a suitable session is currently confirmed.",
    action: "Check the host invitation",
  },
  {
    id: "join-organization",
    kind: "Organization need",
    title: "Help a small organization clarify one service flow",
    why: "A concrete flow gives a product designer a useful boundary and a finish line.",
    source: "Organization request to verify",
    sourceFact:
      "The live product would publish only a need the organization has made current and public.",
    uncertainty:
      "Decision authority, available staff time, and the expected handoff.",
    action: "Inspect the current ask",
  },
  {
    id: "join-community",
    kind: "Community",
    title: "Join a recurring peer critique with a defined contribution rhythm",
    why: "A recurring but bounded commitment can create useful continuity without a talent profile.",
    source: "Community schedule to verify",
    sourceFact:
      "The live product would show the organizer’s current description and participation route.",
    uncertainty: "Next meeting, capacity, and expected preparation.",
    action: "Check the next meeting",
  },
];

const ORGANIZATION_PATHS: readonly LocalPath[] = [
  {
    id: "org-record",
    kind: "Public-source suggestion",
    title: "Review what public sources currently support",
    why: "One coherent record should replace corrections across several disconnected lists.",
    source: "Official website and public sources",
    sourceFact:
      "The live product would show each public claim, its source, observation date, and correction path.",
    uncertainty:
      "Whether the sources are current and whether the organization wants to control future changes.",
    action: "Review the public sources",
  },
  {
    id: "org-sources",
    kind: "Verified representation",
    title: "Connect the official schedule, offerings, and access rules",
    why: "Maintained sources let several Buffalo Projects surfaces stay current without duplicate entry.",
    source: "Organization-controlled sources",
    sourceFact:
      "The organization remains authoritative for its own offerings, rules, and decisions.",
    uncertainty:
      "Feed format, update behavior, and the safe replacement boundary.",
    action: "Describe the official sources",
  },
  {
    id: "org-need",
    kind: "Verified contribution",
    title: "Contribute one specific need with an owner and response route",
    why: "People can join useful work only when the ask is current, concrete, and source-owned.",
    source: "Authorized organization representative",
    sourceFact:
      "The organization defines the need, commitment, response route, and decision.",
    uncertainty:
      "Who will respond and how quickly the status can be kept current.",
    action: "Prepare an authorized change",
  },
  {
    id: "org-distribution",
    kind: "Distribution",
    title: "Preview where the same source-backed record would appear",
    why: "A single maintained contribution can support Find, Make, and Join without another portal.",
    source: "Buffalo Projects compiled views",
    sourceFact:
      "Placement and relevance would remain contextual; contribution would not purchase ranking.",
    uncertainty: "Which surfaces have enough demand to make the record useful.",
    action: "Preview contextual uses",
  },
];

const FIXTURES: Record<ModeId, ResultFixture> = {
  make: {
    title: "Civic Signal Map",
    summary:
      "Build a useful neighborhood-alert product from Buffalo public data.",
    contextLabel: "What you’re making",
    interpretation: [
      "The first decision is whether the alerts are useful to residents.",
      "The work needs reliable local data and a small group of test users.",
      "You want evidence before expanding the build.",
    ],
    moves: MAKE_PATHS.slice(0, 3),
    paths: MAKE_PATHS.slice(3),
    changed: "One data source changed and a new testing path is now stronger.",
  },
  find: {
    title: "A product role in Buffalo",
    summary:
      "Find work with real software-product responsibility and local users.",
    contextLabel: "Your search",
    interpretation: [
      "Product ownership matters more than the exact job title.",
      "You want Buffalo-based work used by real customers.",
      "A role, company, event, or focused proof could create the route in.",
    ],
    moves: FIND_PATHS.slice(0, 3),
    paths: FIND_PATHS.slice(3),
    changed: "Two openings changed and one company path is newly relevant.",
  },
  join: {
    title: "A place to contribute product design",
    summary: "Offer a few useful hours each week to practical local work.",
    contextLabel: "What you can bring",
    interpretation: [
      "You want a real, current need rather than a searchable talent profile.",
      "The work should be bounded and useful to a local Project or organization.",
      "A first contribution should not imply a permanent commitment.",
    ],
    moves: JOIN_PATHS.slice(0, 3),
    paths: JOIN_PATHS.slice(3),
    changed:
      "One ask was reconfirmed and one working session is no longer current.",
  },
  organization: {
    title: "Review a possible organization contribution",
    summary:
      "Separate public-source suggestions from organization-controlled changes.",
    contextLabel: "Proposed contribution",
    interpretation: [
      "The organization owns its offerings, access rules, needs, and decisions.",
      "Anyone may point Buffalo Projects to public evidence without representing the organization.",
      "Identity and authority are required before an organization-controlled change is accepted.",
    ],
    moves: ORGANIZATION_PATHS.slice(0, 3),
    paths: ORGANIZATION_PATHS.slice(3),
    changed: "One source changed and an outdated offering needs confirmation.",
  },
};

function getMode(id: ModeId) {
  return MODES.find((mode) => mode.id === id) ?? MODES[0];
}

function downloadResult(
  format: "md" | "json",
  mode: ModeDefinition,
  fixture: ResultFixture,
  input: string,
  addedIds: ReadonlySet<string>,
  refreshed: boolean,
) {
  const paths = [...fixture.moves, ...fixture.paths];
  const nextSteps = paths.filter((path) => addedIds.has(path.id));
  const payload = {
    prototype: true,
    revision: refreshed ? 2 : 1,
    mode: mode.label,
    input,
    title: fixture.title,
    summary: fixture.summary,
    nextSteps,
    change: refreshed ? fixture.changed : null,
    paths,
  };
  const content =
    format === "json"
      ? JSON.stringify(payload, null, 2)
      : [
          `# ${fixture.title}`,
          "",
          `> Illustrative Buffalo Projects interface study. Not live research.`,
          "",
          fixture.summary,
          "",
          "## What you brought",
          "",
          input,
          "",
          ...(refreshed
            ? ["## Example revision 02", "", fixture.changed, ""]
            : []),
          ...(nextSteps.length > 0
            ? [
                "## Selected next steps",
                "",
                ...nextSteps.flatMap((path) => [`- ${path.title}`, ""]),
              ]
            : []),
          "## Local paths",
          "",
          ...paths.flatMap((path) => [
            `### ${path.title}`,
            "",
            path.why,
            "",
            `- Source: ${path.source}`,
            `- Uncertain: ${path.uncertainty}`,
            "",
          ]),
        ].join("\n");
  const blob = new Blob([content], {
    type: format === "json" ? "application/json" : "text/markdown",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `buffalo-projects-example.${format}`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className={styles["wordmark"]} data-compact={compact}>
      <BuffaloProjectsMark className={styles["rocket"]} />
      <span>
        <strong>Buffalo</strong>
        <strong>Projects</strong>
      </span>
    </span>
  );
}

function PathRow({
  path,
  selected,
  onSelect,
  index,
}: {
  path: LocalPath;
  selected: boolean;
  onSelect: () => void;
  index?: number;
}) {
  return (
    <button
      aria-pressed={selected}
      className={styles["pathRow"]}
      data-selected={selected}
      id={`participation-path-${path.id}`}
      onClick={onSelect}
      type="button"
    >
      {typeof index === "number" ? (
        <span className={styles["pathNumber"]}>
          {String(index + 1).padStart(2, "0")}
        </span>
      ) : (
        <span className={styles["pathNode"]} aria-hidden="true" />
      )}
      <span className={styles["pathCopy"]}>
        <span className={styles["pathKind"]}>{path.kind}</span>
        <strong>{path.title}</strong>
        <span>{path.why}</span>
        <small>{path.source}</small>
      </span>
      <span className={styles["rowArrow"]} aria-hidden="true">
        →
      </span>
    </button>
  );
}

function InspectorContent({
  path,
  added,
  onAdd,
  onSourceAction,
  showClose = false,
}: {
  path: LocalPath;
  added: boolean;
  onAdd: () => void;
  onSourceAction: () => void;
  showClose?: boolean;
}) {
  return (
    <div className={styles["inspectorContent"]}>
      <div className={styles["inspectorTopline"]}>
        <span>{path.kind}</span>
        {showClose ? (
          <DialogPrimitive.Close
            aria-label="Close path details"
            autoFocus
            className={styles["closeButton"]}
          >
            ×
          </DialogPrimitive.Close>
        ) : null}
      </div>

      <div className={styles["inspectorTitle"]}>
        <h2>{path.title}</h2>
        <p>{path.why}</p>
      </div>

      <section className={styles["evidenceBlock"]}>
        <h3>What the source would establish</h3>
        <p>{path.sourceFact}</p>
        <small>{path.source}</small>
      </section>

      <section className={styles["evidenceBlock"]}>
        <h3>What remains uncertain</h3>
        <p>{path.uncertainty}</p>
      </section>

      <section className={styles["prototypeEvidence"]}>
        <span>Prototype evidence</span>
        <p>Illustrative only · no live source was checked for this study.</p>
      </section>

      <div className={styles["inspectorActions"]}>
        <button
          className={styles["primaryButton"]}
          onClick={onSourceAction}
          type="button"
        >
          {path.action}
          <span aria-hidden="true">↗</span>
        </button>
        <button
          className={styles["secondaryButton"]}
          onClick={onAdd}
          type="button"
        >
          {added ? "Remove from next steps" : "Add to next steps"}
          <span aria-hidden="true">{added ? "✓" : "+"}</span>
        </button>
      </div>
    </div>
  );
}

export function ParticipationModes() {
  const [modeId, setModeId] = useState<ModeId | null>(null);
  const [stage, setStage] = useState<Stage>("start");
  const [input, setInput] = useState("");
  const [selectedPathId, setSelectedPathId] = useState("");
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [retentionOpen, setRetentionOpen] = useState(false);
  const [currentKept, setCurrentKept] = useState(false);
  const [savedWork, setSavedWork] = useState<SavedWork | null>(null);
  const [refreshed, setRefreshed] = useState(false);
  const [addedIds, setAddedIds] = useState<Set<string>>(() => new Set());
  const [status, setStatus] = useState("");
  const continuationTriggerRef = useRef<HTMLButtonElement>(null);

  const mode = modeId ? getMode(modeId) : null;
  const personalMode =
    modeId && modeId !== "organization" ? (mode ?? DEFAULT_MODE) : DEFAULT_MODE;
  const fixture = modeId ? FIXTURES[modeId] : null;
  const savedMode = savedWork ? getMode(savedWork.modeId) : null;
  const savedFixture = savedWork ? FIXTURES[savedWork.modeId] : null;
  const isOrganization = modeId === "organization";
  const contextLabel =
    modeId === "make" && currentKept ? "Your Project" : fixture?.contextLabel;
  const selectedPath = useMemo(() => {
    if (!fixture) {
      return null;
    }
    return (
      [...fixture.moves, ...fixture.paths].find(
        (path) => path.id === selectedPathId,
      ) ??
      fixture.moves[0] ??
      null
    );
  }, [fixture, selectedPathId]);
  const nextSteps = useMemo(
    () =>
      fixture
        ? [...fixture.moves, ...fixture.paths].filter((path) =>
            addedIds.has(path.id),
          )
        : [],
    [addedIds, fixture],
  );

  useEffect(() => {
    if (stage !== "research") {
      return;
    }
    const timer = window.setTimeout(() => setStage("result"), 1200);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const chooseMode = (next: ModeId) => {
    setModeId(next);
    setInput("");
    setCurrentKept(false);
    setRefreshed(false);
    setAddedIds(new Set());
    setStatus("");
  };

  const fillExample = () => {
    if (mode) {
      setInput(mode.sample);
    }
  };

  const prepareResult = () => {
    if (!mode || !fixture || !input.trim()) {
      return;
    }
    setSelectedPathId(fixture.moves[0]?.id ?? "");
    setCurrentKept(false);
    setRefreshed(false);
    setAddedIds(new Set());
    setStage("research");
    setStatus("");
  };

  const startAgain = () => {
    setModeId(null);
    setStage("start");
    setInput("");
    setSelectedPathId("");
    setMobileInspectorOpen(false);
    setRetentionOpen(false);
    setCurrentKept(false);
    setRefreshed(false);
    setAddedIds(new Set());
    setStatus("");
  };

  const selectPath = (path: LocalPath) => {
    setSelectedPathId(path.id);
    if (window.matchMedia("(max-width: 1120px)").matches) {
      setMobileInspectorOpen(true);
    }
  };

  const toggleAdded = () => {
    if (!selectedPath) {
      return;
    }
    setAddedIds((current) => {
      const next = new Set(current);
      if (next.has(selectedPath.id)) {
        next.delete(selectedPath.id);
      } else {
        next.add(selectedPath.id);
      }
      return next;
    });
  };

  const closeRetention = () => {
    setRetentionOpen(false);
    window.setTimeout(() => continuationTriggerRef.current?.focus(), 0);
  };

  const openSavedWork = () => {
    if (!savedWork || !savedMode || !savedFixture) {
      return;
    }
    setModeId(savedWork.modeId);
    setInput(savedWork.input);
    setAddedIds(new Set(savedWork.addedIds));
    setRefreshed(savedWork.refreshed);
    setCurrentKept(true);
    setSelectedPathId(savedFixture.moves[0]?.id ?? "");
    setStage("result");
  };

  const updateSavedWorkState = (state: WorkState) => {
    setSavedWork((current) => (current ? { ...current, state } : current));
  };

  if (stage === "start") {
    return (
      <main className={`bp-system ${styles["shell"]}`} data-participation-study>
        <header className={styles["startHeader"]}>
          <Wordmark />
          <Link className={styles["studyLink"]} href="/design">
            Continuation study · example records
          </Link>
        </header>

        <section className={styles["startField"]} aria-labelledby="start-title">
          <div className={styles["startQuestion"]}>
            <p>Buffalo and Western New York</p>
            <h1 id="start-title">
              {isOrganization
                ? "Connect what your organization makes possible."
                : "What are you trying to do in Buffalo?"}
            </h1>
            <span>
              {isOrganization
                ? "Add one current source. Buffalo Projects can carry its openings, events, programs, tools, spaces, and requests into the places where they are useful."
                : "Tell us what you want to move. We will work out whether the useful path is a person, opening, event, place, program, tool, or something else."}
            </span>
            {!isOrganization && savedWork && savedFixture ? (
              <button
                className={styles["returnCard"]}
                onClick={() => setStage("work")}
                type="button"
              >
                <span>
                  <small>Continue what you started</small>
                  <strong>{savedFixture.title}</strong>
                  <b>{savedFixture.changed}</b>
                </span>
                <i aria-hidden="true">→</i>
              </button>
            ) : null}
          </div>

          <div className={styles["startEntry"]}>
            <div className={styles["entrySwitch"]} aria-label="Choose a path">
              <button
                aria-pressed={!isOrganization}
                data-selected={!isOrganization}
                onClick={() => chooseMode("make")}
                type="button"
              >
                <span>For people</span>
                <strong>Get something done</strong>
              </button>
              <button
                aria-pressed={isOrganization}
                data-selected={isOrganization}
                onClick={() => chooseMode("organization")}
                type="button"
              >
                <span>For organizations</span>
                <strong>Connect what you offer</strong>
              </button>
            </div>

            {isOrganization ? (
              <div className={styles["organizationIntegration"]}>
                <div className={styles["unifiedHeading"]}>
                  <span>Start with one source</span>
                  <small>No integration project required</small>
                </div>
                <Intake
                  input={input}
                  mode={ORGANIZATION_MODE}
                  onInput={setInput}
                  onPrepare={prepareResult}
                  onUseExample={fillExample}
                />
                <div className={styles["connectionLevels"]}>
                  <p>
                    Buffalo Projects can begin at the level you already have
                  </p>
                  <ol>
                    <li>
                      <span>01</span>
                      <div>
                        <strong>Public page</strong>
                        <small>
                          We observe it and keep every claim tied to the source.
                        </small>
                      </div>
                    </li>
                    <li>
                      <span>02</span>
                      <div>
                        <strong>Feed or calendar</strong>
                        <small>
                          Changes stay current without another dashboard.
                        </small>
                      </div>
                    </li>
                    <li>
                      <span>03</span>
                      <div>
                        <strong>API or agent</strong>
                        <small>
                          Your system can publish and receive structured
                          actions.
                        </small>
                      </div>
                    </li>
                  </ol>
                </div>
              </div>
            ) : (
              <div className={styles["unifiedEntry"]}>
                <div className={styles["unifiedHeading"]}>
                  <span>Start with the work</span>
                  <small>No account required</small>
                </div>
                <Intake
                  input={input}
                  mode={personalMode}
                  onInput={(value) => {
                    if (!modeId) {
                      setModeId("make");
                    }
                    setInput(value);
                  }}
                  onPrepare={prepareResult}
                  onUseExample={() => {
                    if (!modeId) {
                      chooseMode("make");
                      setInput(DEFAULT_MODE.sample);
                      return;
                    }
                    fillExample();
                  }}
                  unified
                />
                <div className={styles["exampleRoutes"]}>
                  <span>Or start from an example</span>
                  <div>
                    {PERSONAL_MODES.map((candidate) => (
                      <button
                        key={candidate.id}
                        onClick={() => {
                          chooseMode(candidate.id);
                          setInput(candidate.sample);
                        }}
                        type="button"
                      >
                        <strong>{candidate.label}</strong>
                        <small>{candidate.description}</small>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <footer className={styles["startFooter"]}>
          <span>No account to begin.</span>
          <span>Your work stays yours.</span>
          <span>Sources keep their authority.</span>
        </footer>
      </main>
    );
  }

  if (stage === "work" && savedWork && savedMode && savedFixture) {
    const activeMove =
      [...savedFixture.moves, ...savedFixture.paths].find((path) =>
        savedWork.addedIds.includes(path.id),
      ) ?? savedFixture.moves[0];

    return (
      <main className={`bp-system ${styles["shell"]}`} data-participation-study>
        <header className={styles["fieldHeader"]}>
          <button
            aria-label="Buffalo Projects home"
            className={styles["brandButton"]}
            onClick={() => setStage("start")}
            type="button"
          >
            <Wordmark compact />
          </button>
          <div className={styles["fieldHeaderActions"]}>
            <span>Your work · private prototype</span>
            <button
              className={styles["headerAction"]}
              onClick={() => setStage("start")}
              type="button"
            >
              Start something else
            </button>
          </div>
        </header>

        <section className={styles["workHeading"]}>
          <div>
            <p>Your active work</p>
            <h1>{savedFixture.title}</h1>
            <blockquote>{savedWork.input}</blockquote>
          </div>
          <div className={styles["workHeadingActions"]}>
            <span>Kept for seven days in this example</span>
            <button onClick={openSavedWork} type="button">
              Open the current brief <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>

        <div className={styles["workLayout"]}>
          <section className={styles["activeMove"]}>
            <div className={styles["sectionHeading"]}>
              <h2 className={styles["sectionTitle"]}>Move this now</h2>
              <span>One next step, not another feed</span>
            </div>
            {activeMove ? (
              <div className={styles["activeMoveBody"]}>
                <span>{activeMove.kind}</span>
                <h3>{activeMove.title}</h3>
                <p>{activeMove.why}</p>
                <div>
                  <button
                    onClick={() => updateSavedWorkState("working")}
                    type="button"
                  >
                    {activeMove.action}
                    <span aria-hidden="true">↗</span>
                  </button>
                  <button onClick={openSavedWork} type="button">
                    See the evidence
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          <aside className={styles["returnRail"]}>
            <section className={styles["changePanel"]}>
              <p>Since your first brief</p>
              <strong>{savedFixture.changed}</strong>
              <span>
                A return should begin with the delta, not make you reconstruct
                the original search.
              </span>
              <button
                onClick={() => {
                  setSavedWork((current) =>
                    current ? { ...current, refreshed: true } : current,
                  );
                  openSavedWork();
                  setRefreshed(true);
                }}
                type="button"
              >
                Review what changed <span aria-hidden="true">↻</span>
              </button>
            </section>

            <section className={styles["workState"]}>
              <p>Where is this now?</p>
              <div>
                {(
                  [
                    ["working", "I’m working on it"],
                    ["stuck", "I’m stuck"],
                    ["finished", "This moved forward"],
                  ] as const
                ).map(([state, label]) => (
                  <button
                    aria-pressed={savedWork.state === state}
                    data-selected={savedWork.state === state}
                    key={state}
                    onClick={() => updateSavedWorkState(state)}
                    type="button"
                  >
                    {label}
                    <span aria-hidden="true">
                      {savedWork.state === state ? "✓" : "→"}
                    </span>
                  </button>
                ))}
              </div>
              <small>
                This is the smallest useful feedback loop: progress changes the
                next answer; it is not an engagement score.
              </small>
            </section>
          </aside>
        </div>
      </main>
    );
  }

  if (!mode || !fixture) {
    return null;
  }

  if (stage === "research") {
    return (
      <main className={`bp-system ${styles["shell"]}`} data-participation-study>
        <header className={styles["fieldHeader"]}>
          <button
            aria-label="Start a new request"
            className={styles["brandButton"]}
            onClick={startAgain}
            type="button"
          >
            <Wordmark compact />
          </button>
          <button
            className={styles["headerAction"]}
            onClick={startAgain}
            type="button"
          >
            Cancel
          </button>
        </header>
        <section className={styles["researchField"]} aria-live="polite">
          <div className={styles["researchContext"]}>
            <p>{mode.label}</p>
            <h1>Finding what can move this forward.</h1>
            <blockquote>{input}</blockquote>
            <small>
              This study uses illustrative records. Nothing entered here leaves
              this browser.
            </small>
          </div>
          <ol className={styles["researchSteps"]}>
            <li data-state="complete">
              <span>01</span>
              <div>
                <strong>Understanding your aim</strong>
                <small>Complete</small>
              </div>
            </li>
            <li data-state="active">
              <span>02</span>
              <div>
                <strong>Checking current local sources</strong>
                <small>In progress</small>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>Verifying the strongest paths</strong>
                <small>Next</small>
              </div>
            </li>
          </ol>
        </section>
      </main>
    );
  }

  return (
    <main className={`bp-system ${styles["shell"]}`} data-participation-study>
      <header className={styles["fieldHeader"]}>
        <button
          aria-label="Start a new request"
          className={styles["brandButton"]}
          onClick={startAgain}
          type="button"
        >
          <Wordmark compact />
        </button>
        <div className={styles["fieldHeaderActions"]}>
          <span>Example result · not live research</span>
          <button
            className={styles["headerAction"]}
            onClick={startAgain}
            type="button"
          >
            New
          </button>
          {savedWork ? (
            <button
              className={styles["headerAction"]}
              onClick={() => setStage("work")}
              type="button"
            >
              Your work
            </button>
          ) : null}
        </div>
      </header>

      <section className={styles["resultHeading"]}>
        <div>
          <p>{mode.label}</p>
          <h1>{fixture.title}</h1>
          <span>{fixture.summary}</span>
        </div>
        <div className={styles["resultMeta"]}>
          <span>
            {isOrganization
              ? "Draft review · nothing submitted"
              : currentKept
                ? "Kept for this prototype"
                : "Not saved by Buffalo Projects"}
          </span>
          <button
            className={styles["refreshButton"]}
            onClick={() => setRefreshed(true)}
            type="button"
          >
            {refreshed ? "Example revision 02" : "Show example change"}
            <span aria-hidden="true">↻</span>
          </button>
        </div>
      </section>

      {refreshed ? (
        <section className={styles["changeStrip"]} aria-label="What changed">
          <strong>Example revision 02</strong>
          <span>{fixture.changed}</span>
          <button onClick={() => setRefreshed(false)} type="button">
            Dismiss
          </button>
        </section>
      ) : null}

      <div className={styles["fieldLayout"]}>
        <aside className={styles["contextRail"]} aria-label={contextLabel}>
          <div className={styles["contextSection"]}>
            <p>{contextLabel}</p>
            <blockquote>{input}</blockquote>
            <button onClick={() => setStage("start")} type="button">
              Change
            </button>
          </div>
          <div className={styles["contextSection"]}>
            <p>We understood</p>
            <ul>
              {fixture.interpretation.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          {isOrganization ? (
            <div className={styles["ownershipNote"]}>
              <strong>No organization change submitted</strong>
              <span>
                A public-source suggestion does not claim to represent the
                organization. Organization-controlled changes require verified
                identity and authority before review.
              </span>
              <div className={styles["organizationRoutes"]}>
                <span>
                  <b>Suggest a public source</b>
                  No organization identity required.
                </span>
                <span>
                  <b>Control organization information</b>
                  Verified representation required.
                </span>
              </div>
            </div>
          ) : (
            <div className={styles["ownershipNote"]}>
              <strong>
                {currentKept
                  ? modeId === "make"
                    ? "Private Project continuation"
                    : "Private continuation"
                  : "Not retained"}
              </strong>
              <span>
                {currentKept
                  ? "This is a prototype choice only. No server record was created."
                  : "Download the result, or choose what Buffalo Projects may keep."}
              </span>
              <button
                onClick={() => setRetentionOpen(true)}
                ref={continuationTriggerRef}
                type="button"
              >
                {currentKept ? "Change continuation" : "Keep this moving"}
              </button>
            </div>
          )}
        </aside>

        <section
          className={styles["answerField"]}
          aria-label="Relevant opportunities and next moves"
        >
          {refreshed ? (
            <section className={styles["answerSection"]}>
              <div className={styles["sectionHeading"]}>
                <h2 className={styles["sectionTitle"]}>
                  Changed in this result
                </h2>
                <span>Illustrative revision, not a live source check</span>
              </div>
              <div className={styles["revisionCard"]}>
                <strong>{fixture.changed}</strong>
                <span>
                  Revision 01 remains in the exported record; revision 02 adds
                  this explicit delta.
                </span>
              </div>
            </section>
          ) : null}

          <section className={styles["answerSection"]}>
            <div className={styles["sectionHeading"]}>
              <h2 className={styles["sectionTitle"]}>The three moves</h2>
              <span>Ranked for this aim</span>
            </div>
            <div className={styles["pathList"]}>
              {fixture.moves.map((path, index) => (
                <PathRow
                  index={index}
                  key={path.id}
                  onSelect={() => selectPath(path)}
                  path={path}
                  selected={selectedPath?.id === path.id}
                />
              ))}
            </div>
          </section>

          <section className={styles["answerSection"]}>
            <div className={styles["sectionHeading"]}>
              <h2 className={styles["sectionTitle"]}>Relevant opportunities</h2>
              <span>Categories appear only when useful</span>
            </div>
            <div className={styles["fieldPathList"]}>
              {fixture.paths.map((path) => (
                <PathRow
                  key={path.id}
                  onSelect={() => selectPath(path)}
                  path={path}
                  selected={selectedPath?.id === path.id}
                />
              ))}
            </div>
          </section>

          {nextSteps.length > 0 ? (
            <section className={styles["answerSection"]}>
              <div className={styles["sectionHeading"]}>
                <h2 className={styles["sectionTitle"]}>Your next steps</h2>
                <span>Included in Markdown and JSON exports</span>
              </div>
              <ul className={styles["nextStepList"]}>
                {nextSteps.map((path) => (
                  <li key={path.id}>
                    <span>
                      <small>{path.kind}</small>
                      <strong>{path.title}</strong>
                    </span>
                    <button
                      onClick={() =>
                        setAddedIds((current) => {
                          const next = new Set(current);
                          next.delete(path.id);
                          return next;
                        })
                      }
                      type="button"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className={styles["exportRow"]}>
            <div>
              <p>Take the result with you</p>
              <span>
                Sources, uncertainty, and your original context travel with it.
              </span>
            </div>
            <div>
              <button
                onClick={() =>
                  downloadResult(
                    "md",
                    mode,
                    fixture,
                    input,
                    addedIds,
                    refreshed,
                  )
                }
                type="button"
              >
                Download .md
              </button>
              <button
                onClick={() =>
                  downloadResult(
                    "json",
                    mode,
                    fixture,
                    input,
                    addedIds,
                    refreshed,
                  )
                }
                type="button"
              >
                Use elsewhere .json
              </button>
            </div>
          </section>
        </section>

        {selectedPath ? (
          <aside
            className={styles["desktopInspector"]}
            aria-label="Selected path details"
          >
            <InspectorContent
              added={addedIds.has(selectedPath.id)}
              onAdd={toggleAdded}
              onSourceAction={() =>
                setStatus("This illustrative path has no live source to open.")
              }
              path={selectedPath}
            />
          </aside>
        ) : null}
      </div>

      <DialogPrimitive.Root
        open={mobileInspectorOpen && selectedPath !== null}
        onOpenChange={setMobileInspectorOpen}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className={styles["sheetScrim"]} />
          {selectedPath ? (
            <DialogPrimitive.Popup
              aria-label="Selected path details"
              className={`bp-system ${styles["mobileInspector"]}`}
              finalFocus={() =>
                document.getElementById(`participation-path-${selectedPath.id}`)
              }
              initialFocus
            >
              <InspectorContent
                added={addedIds.has(selectedPath.id)}
                onAdd={toggleAdded}
                onSourceAction={() =>
                  setStatus(
                    "This illustrative path has no live source to open.",
                  )
                }
                path={selectedPath}
                showClose
              />
            </DialogPrimitive.Popup>
          ) : null}
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {retentionOpen ? (
        <DialogPrimitive.Root
          open
          onOpenChange={(open) => {
            if (!open) {
              closeRetention();
            }
          }}
        >
          <DialogPrimitive.Portal>
            <DialogPrimitive.Backdrop className={styles["retentionScrim"]} />
            <DialogPrimitive.Popup
              className={`bp-system ${styles["retentionDialog"]}`}
              finalFocus={false}
              initialFocus
            >
              <DialogPrimitive.Close
                aria-label="Close continuation choices"
                autoFocus
                className={styles["dialogClose"]}
              >
                ×
              </DialogPrimitive.Close>
              <p>Private continuation</p>
              <DialogPrimitive.Title>
                How should this continue?
              </DialogPrimitive.Title>
              <DialogPrimitive.Description
                className={styles["dialogDescription"]}
              >
                These controls demonstrate the permission boundary. This design
                study does not store or transmit your text.
              </DialogPrimitive.Description>
              <div className={styles["retentionChoices"]}>
                <button
                  onClick={() => {
                    downloadResult(
                      "md",
                      mode,
                      fixture,
                      input,
                      addedIds,
                      refreshed,
                    );
                    closeRetention();
                  }}
                  type="button"
                >
                  <strong>Keep your own copy</strong>
                  <span>Download it. Buffalo Projects retains nothing.</span>
                  <i aria-hidden="true">→</i>
                </button>
                <button
                  onClick={() => {
                    setCurrentKept(true);
                    if (modeId && modeId !== "organization") {
                      setSavedWork({
                        modeId,
                        input,
                        addedIds: [...addedIds],
                        refreshed,
                        state: "ready",
                      });
                    }
                    closeRetention();
                    setStage("work");
                  }}
                  type="button"
                >
                  <strong>
                    {modeId === "make"
                      ? "Keep this Project active for seven days"
                      : "Keep this work active for seven days"}
                  </strong>
                  <span>
                    Return to changes and the next move, then delete the private
                    copy.
                  </span>
                  <i aria-hidden="true">→</i>
                </button>
              </div>
            </DialogPrimitive.Popup>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      ) : null}

      <p className={styles["liveStatus"]} aria-live="polite">
        {status}
      </p>
    </main>
  );
}

function Intake({
  mode,
  input,
  onInput,
  onPrepare,
  onUseExample,
  unified = false,
}: {
  mode: ModeDefinition;
  input: string;
  onInput: (value: string) => void;
  onPrepare: () => void;
  onUseExample: () => void;
  unified?: boolean;
}) {
  return (
    <form
      className={styles["intake"]}
      onSubmit={(event) => {
        event.preventDefault();
        onPrepare();
      }}
    >
      <div className={styles["intakeIntro"]}>
        <p>
          {unified
            ? "Describe the result you want, what is already true, and where you are stuck."
            : mode.prompt}
        </p>
        <button onClick={onUseExample} type="button">
          Use the example
        </button>
      </div>
      <label htmlFor={`participation-${mode.id}`}>
        {unified ? "What are you trying to move forward?" : mode.inputLabel}
      </label>
      <textarea
        autoFocus
        id={`participation-${mode.id}`}
        onChange={(event) => onInput(event.target.value)}
        placeholder={mode.sample}
        rows={mode.id === "find" ? 3 : 5}
        value={input}
      />
      <div className={styles["intakeFooter"]}>
        <span>
          Not saved by Buffalo Projects unless you choose to keep the result.
        </span>
        <button disabled={!input.trim()} type="submit">
          Prepare an example result
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </form>
  );
}
