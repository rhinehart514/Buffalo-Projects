"use client";

import {
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  Coffee,
  DoorOpen,
  Eye,
  Hand,
  Laptop,
  MessageCircle,
  MousePointer2,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

const VARIANTS = [
  { key: "commons", label: "The Commons" },
  { key: "tracks", label: "Hosted Tracks" },
  { key: "studio", label: "Open Studio" },
] as const;

type VariantKey = (typeof VARIANTS)[number]["key"];
type ScenarioKey = "first-timer" | "quiet" | "helper" | "social";

interface Scenario {
  key: ScenarioKey;
  label: string;
  person: string;
  arrives: string;
  wants: string;
  icon: typeof Sparkles;
}

const SCENARIOS: readonly Scenario[] = [
  {
    key: "first-timer",
    label: "First-time beginner",
    person: "Maya",
    arrives: "alone, without a laptop or a Project",
    wants: "a dignified way to begin without performing confidence",
    icon: Sparkles,
  },
  {
    key: "quiet",
    label: "Quiet worker",
    person: "Andre",
    arrives: "with work already in progress",
    wants: "focus, with the option—not obligation—to talk",
    icon: Laptop,
  },
  {
    key: "helper",
    label: "Returning helper",
    person: "Sam",
    arrives: "knowing the room and several Participants",
    wants: "to offer help without becoming a gatekeeper or default mentor",
    icon: Hand,
  },
  {
    key: "social",
    label: "Here to meet people",
    person: "Nia",
    arrives: "without a task, hoping for real conversation",
    wants: "company without prospecting or forced introductions",
    icon: MessageCircle,
  },
] as const;

const STORY: Record<
  VariantKey,
  Record<ScenarioKey, readonly [string, string, string, string]>
> = {
  commons: {
    "first-timer": [
      "The Host meets Maya at the threshold and offers three concrete ways in.",
      "She starts at the beginner bench with a shared device and a small real task.",
      "The bench opens onto the common table, so conversation can happen without a formal introduction.",
      "She leaves knowing the quiet wall and common table are both hers to use next time.",
    ],
    quiet: [
      "The Host points Andre toward the quiet wall without asking him to explain his work.",
      "A visible focus cue prevents casual interruptions while he settles in.",
      "He moves to the common table for tea when he wants conversation.",
      "He leaves without reporting progress or apologizing for working alone.",
    ],
    helper: [
      "Sam chooses a small “happy to help” marker at the common table.",
      "The marker applies only tonight and names no expertise or rank.",
      "The Host asks before introducing Maya; Sam can accept or decline.",
      "Sam returns the marker before leaving and keeps no special status.",
    ],
    social: [
      "The Host invites Nia to the common table and explains what people are doing.",
      "She can join tea, watch a shared task, or ask to hear about an open activity.",
      "Conversation grows beside visible work rather than a networking prompt.",
      "Contact exchange happens only if both people choose it.",
    ],
  },
  tracks: {
    "first-timer": [
      "The Host shows Maya three scheduled tracks: Begin, Build, and Ask.",
      "She joins Begin, where equipment and a starter activity are already prepared.",
      "She meets the same small group through the shared activity.",
      "She leaves with a clear next track, though the room can feel programmed for her.",
    ],
    quiet: [
      "Andre chooses Build and receives a table reserved for independent work.",
      "Track signage tells others that conversation is secondary there.",
      "The shared transition between tracks interrupts his focus midway through.",
      "He leaves with clarity, but the Session may have felt like structured coworking.",
    ],
    helper: [
      "Sam signs up to assist the Ask track for one bounded period.",
      "The Host owns the track and protects Sam from becoming permanently on call.",
      "People know exactly where help is available.",
      "The helper role is legible, but it starts to resemble a mentor program.",
    ],
    social: [
      "Nia joins Ask because it is the most conversational track.",
      "Prompts create easy openings with other Participants.",
      "She meets people quickly, but the shared agenda determines the conversation.",
      "She leaves connected, though serendipity had little room to operate.",
    ],
  },
  studio: {
    "first-timer": [
      "Maya sees a board of Participant-written activity notes at the entrance.",
      "The Host helps her add “trying AI for the first time” without making it public.",
      "She chooses an open desk near someone who marked “company welcome.”",
      "She finds autonomy, but the board asks her to describe herself before she has begun.",
    ],
    quiet: [
      "Andre takes a desk and turns its small signal to “focused.”",
      "No shared opening interrupts him and the Host does not route him anywhere.",
      "He changes the signal to “coffee” when he wants conversation.",
      "The model protects autonomy well, but can feel like ordinary coworking.",
    ],
    helper: [
      "Sam adds a temporary “can help with code” note to the activity board.",
      "Participants approach him directly when their needs overlap.",
      "The Host intervenes only if demand becomes uncomfortable.",
      "The note is useful, but expertise starts becoming social currency.",
    ],
    social: [
      "Nia scans the activity board for people open to conversation.",
      "She approaches a table whose signal says “company welcome.”",
      "Mutual intent is visible without a forced introduction.",
      "The room makes meeting efficient, but risks turning people into live profiles.",
    ],
  },
};

const variantStyles: Record<
  VariantKey,
  { accent: string; soft: string; border: string; ink: string }
> = {
  commons: {
    accent: "bg-[#2196f3] text-[#102a36]",
    soft: "bg-[#e3f2fd]",
    border: "border-[#2196f3]",
    ink: "text-[#1565c0]",
  },
  tracks: {
    accent: "bg-[#bd4f2e] text-white",
    soft: "bg-[#f4ded4]",
    border: "border-[#bd4f2e]",
    ink: "text-[#7d2f19]",
  },
  studio: {
    accent: "bg-[#2e7254] text-white",
    soft: "bg-[#dcebe3]",
    border: "border-[#2e7254]",
    ink: "text-[#1e543d]",
  },
};

function PrototypeSwitcher({ current }: { current: VariantKey }) {
  const router = useRouter();
  const currentIndex = VARIANTS.findIndex((variant) => variant.key === current);

  const move = (direction: -1 | 1) => {
    const next =
      VARIANTS[(currentIndex + direction + VARIANTS.length) % VARIANTS.length];
    if (next) {
      router.replace(`?variant=${next.key}`);
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowLeft") {
        move(-1);
      }
      if (event.key === "ArrowRight") {
        move(1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (process.env.NODE_ENV === "production") {
    return null;
  }

  const label = VARIANTS[currentIndex]?.label ?? current;
  return (
    <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-[#111] p-1.5 text-white shadow-2xl">
      <button
        type="button"
        aria-label="Previous room model"
        onClick={() => move(-1)}
        className="grid size-10 place-items-center rounded-full hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <ArrowLeft className="size-4" />
      </button>
      <div className="min-w-44 px-3 text-center text-xs font-semibold tracking-wide">
        {currentIndex + 1} / {VARIANTS.length} · {label}
      </div>
      <button
        type="button"
        aria-label="Next room model"
        onClick={() => move(1)}
        className="grid size-10 place-items-center rounded-full hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <ArrowRight className="size-4" />
      </button>
    </div>
  );
}

function RoomBlock({
  className,
  icon: Icon,
  title,
  detail,
}: {
  className: string;
  icon: typeof Coffee;
  title: string;
  detail: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-[1.6rem] border p-5 ${className}`}
    >
      <Icon className="mb-8 size-5" aria-hidden />
      <p className="font-semibold">{title}</p>
      <p className="mt-1 max-w-48 text-xs leading-relaxed opacity-70">
        {detail}
      </p>
    </div>
  );
}

function CommonsPlan() {
  return (
    <div className="grid min-h-[530px] grid-cols-12 grid-rows-12 gap-3 rounded-[2rem] border border-black/12 bg-white/40 p-3">
      <RoomBlock
        className="col-span-4 row-span-4 border-[#2196f3]/30 bg-[#e3f2fd]"
        icon={DoorOpen}
        title="Welcome threshold"
        detail="Host, coat hooks, tonight’s simple room map"
      />
      <RoomBlock
        className="col-span-8 row-span-7 border-black/12 bg-[#fffdf8]"
        icon={Users}
        title="The common table"
        detail="Visible work, tea, conversation, and shared activity overlap"
      />
      <RoomBlock
        className="col-span-4 row-span-5 border-amber-900/15 bg-[#f6e6be]"
        icon={Wrench}
        title="Begin bench"
        detail="Shared tools, devices, and real beginner-safe starts"
      />
      <RoomBlock
        className="col-span-5 row-span-5 border-black/12 bg-[#e9e5dc]"
        icon={Laptop}
        title="Quiet wall"
        detail="Four focus seats; conversation happens elsewhere"
      />
      <RoomBlock
        className="col-span-3 row-span-3 border-black/12 bg-[#e7d9c9]"
        icon={Coffee}
        title="Soft edge"
        detail="Two chairs and tea; no agenda"
      />
    </div>
  );
}

function TracksPlan() {
  const tracks = [
    {
      title: "BEGIN",
      detail: "A hosted first activity with shared equipment",
      icon: Sparkles,
      bg: "bg-[#f7d7c8]",
    },
    {
      title: "BUILD",
      detail: "Long independent work with a visible focus norm",
      icon: Laptop,
      bg: "bg-[#e8e0cf]",
    },
    {
      title: "ASK",
      detail: "Conversation, questions, and bounded help",
      icon: CircleHelp,
      bg: "bg-[#efd2c8]",
    },
  ] as const;
  return (
    <div className="min-h-[530px] rounded-[2rem] border border-black/12 bg-[#fffaf0] p-5">
      <div className="mb-5 flex items-center justify-between rounded-2xl bg-[#bd4f2e] px-5 py-3 text-white">
        <span className="text-sm font-semibold">18:00 · shared welcome</span>
        <span className="text-xs opacity-75">
          Choose a track after orientation
        </span>
      </div>
      <div className="grid min-h-[430px] gap-4 md:grid-cols-3">
        {tracks.map(({ title, detail, icon: Icon, bg }, index) => (
          <div
            key={title}
            className={`flex flex-col justify-between rounded-[2rem] border border-black/10 p-6 ${bg}`}
          >
            <div>
              <div className="flex items-center justify-between">
                <Icon className="size-6" />
                <span className="font-mono text-xs opacity-45">
                  0{index + 1}
                </span>
              </div>
              <h3 className="mt-12 text-3xl font-black tracking-[-0.05em]">
                {title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed opacity-65">
                {detail}
              </p>
            </div>
            <p className="border-t border-black/10 pt-4 text-xs font-medium">
              Host-supported · changes at 19:15
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function StudioPlan() {
  const signals = ["focused", "company welcome", "happy to help", "coffee"];
  return (
    <div className="grid min-h-[530px] gap-4 rounded-[2rem] border border-black/12 bg-[#edf2ec] p-5 lg:grid-cols-[220px_1fr]">
      <div className="rounded-[1.5rem] bg-[#173d2d] p-5 text-white">
        <MousePointer2 className="size-5" />
        <h3 className="mt-8 text-xl font-semibold">Tonight’s board</h3>
        <p className="mt-2 text-xs leading-relaxed text-white/60">
          Participants add what they are doing and whether company is welcome.
        </p>
        <div className="mt-6 space-y-2">
          {[
            "Trying AI",
            "Writing quietly",
            "Fixing a bike map",
            "Here to talk",
          ].map((item) => (
            <div
              key={item}
              className="rotate-[-1deg] rounded-sm bg-[#f1d777] p-3 text-xs font-medium text-black even:rotate-[1deg] even:bg-[#dae4f7]"
            >
              {item}
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {signals.concat(signals.slice(0, 2)).map((signal, index) => (
          <div
            key={`${signal}-${index}`}
            className="flex min-h-40 flex-col justify-between rounded-[1.4rem] border border-black/10 bg-white/70 p-4"
          >
            <div className="flex items-center justify-between">
              <Laptop className="size-4 opacity-50" />
              <span
                className={`size-2.5 rounded-full ${
                  signal === "focused" ? "bg-[#bd4f2e]" : "bg-[#2e7254]"
                }`}
              />
            </div>
            <div>
              <p className="text-sm font-semibold capitalize">{signal}</p>
              <p className="mt-1 text-[11px] opacity-50">Desk {index + 1}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function VariantSummary({ variant }: { variant: VariantKey }) {
  const content = {
    commons: {
      principle: "The room makes choices visible",
      host: "Welcome at the threshold; gently connect zones when useful.",
      essential: "Common table, quiet wall, beginner bench, soft social edge.",
      risk: "Zones can harden into cliques if the Host stops making them porous.",
      verdict: "Strongest Buffalo Projects fit",
    },
    tracks: {
      principle: "A schedule makes entry obvious",
      host: "Prepare and lead distinct activities with shared transitions.",
      essential: "Three named tracks, prepared materials, visible timing.",
      risk: "The Session becomes a class and Participants wait to be directed.",
      verdict: "Useful ingredient, wrong whole model",
    },
    studio: {
      principle: "Participants publish their own availability",
      host: "Orient once; intervene only when signals fail or conduct drifts.",
      essential: "Activity board, individual desks, temporary social signals.",
      risk: "Feels like coworking and turns people into live profiles.",
      verdict: "Good autonomy, dangerous product logic",
    },
  }[variant];
  const rows = [
    ["Core idea", content.principle],
    ["Host", content.host],
    ["Essential", content.essential],
    ["Failure mode", content.risk],
  ] as const;
  return (
    <div className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-black/10 bg-black/10 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="bg-[#fbf6ea] p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-45">
            {label}
          </p>
          <p className="mt-2 text-sm leading-relaxed">{value}</p>
        </div>
      ))}
      <div className="bg-[#171717] p-4 text-white sm:col-span-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
          Working verdict
        </p>
        <p className="mt-2 text-base font-semibold">{content.verdict}</p>
      </div>
    </div>
  );
}

export function RoomModelPrototype() {
  const searchParams = useSearchParams();
  const requestedVariant = searchParams.get("variant");
  const variant: VariantKey = VARIANTS.some(
    (item) => item.key === requestedVariant,
  )
    ? (requestedVariant as VariantKey)
    : "commons";
  const [scenarioKey, setScenarioKey] = useState<ScenarioKey>("first-timer");
  const scenario = useMemo(
    (): Scenario =>
      SCENARIOS.find((item) => item.key === scenarioKey) ?? SCENARIOS[0]!,
    [scenarioKey],
  );
  const style = variantStyles[variant];
  const story = STORY[variant][scenario.key];

  return (
    <div className="min-h-screen bg-[#f2eadb] pb-28 text-[#171717]">
      <header className="border-b border-black/10 px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-[#171717] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white">
              Throwaway prototype
            </span>
            <span className="text-xs opacity-55">469 Franklin Makerspace</span>
          </div>
          <p className="max-w-xl text-right text-xs leading-relaxed opacity-55">
            Three room models, switchable with the bottom control or arrow keys.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-5 py-8 sm:px-8 lg:py-12">
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1.3fr)_420px]">
          <section>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
              <div>
                <p
                  className={`text-xs font-bold uppercase tracking-[0.16em] ${style.ink}`}
                >
                  Room model{" "}
                  {VARIANTS.findIndex((item) => item.key === variant) + 1}
                </p>
                <h1 className="mt-2 text-4xl font-semibold tracking-[-0.045em] text-[#171717] sm:text-6xl">
                  {VARIANTS.find((item) => item.key === variant)?.label}
                </h1>
              </div>
              <div
                className={`rounded-full px-4 py-2 text-xs font-semibold ${style.accent}`}
              >
                {variant === "commons"
                  ? "Space first"
                  : variant === "tracks"
                    ? "Program first"
                    : "Signals first"}
              </div>
            </div>
            {variant === "commons" ? (
              <CommonsPlan />
            ) : variant === "tracks" ? (
              <TracksPlan />
            ) : (
              <StudioPlan />
            )}
            <VariantSummary variant={variant} />
          </section>

          <aside className="xl:sticky xl:top-8 xl:self-start">
            <div className="rounded-[2rem] border border-black/10 bg-[#fbf6ea] p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-45">
                    Replay the room
                  </p>
                  <h2 className="mt-1 text-xl font-semibold">
                    Choose a person
                  </h2>
                </div>
                <Eye className="size-5 opacity-35" />
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2">
                {SCENARIOS.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setScenarioKey(key)}
                    className={`rounded-xl border p-3 text-left text-xs font-semibold transition ${
                      scenario.key === key
                        ? `${style.accent} ${style.border}`
                        : "border-black/10 bg-white/50 hover:border-black/25"
                    }`}
                  >
                    <Icon className="mb-3 size-4" />
                    {label}
                  </button>
                ))}
              </div>

              <div className={`mt-5 rounded-2xl p-4 ${style.soft}`}>
                <p className="text-sm font-semibold">{scenario.person}</p>
                <p className="mt-1 text-xs leading-relaxed opacity-65">
                  Arrives {scenario.arrives}. Wants {scenario.wants}.
                </p>
              </div>

              <ol className="mt-6 space-y-0">
                {story.map((step, index) => (
                  <li key={step} className="grid grid-cols-[28px_1fr] gap-3">
                    <div className="flex flex-col items-center">
                      <span
                        className={`grid size-7 place-items-center rounded-full text-[10px] font-bold ${
                          index === 0
                            ? style.accent
                            : "border border-black/15 bg-white"
                        }`}
                      >
                        {index + 1}
                      </span>
                      {index < story.length - 1 ? (
                        <span className="h-full min-h-8 w-px bg-black/10" />
                      ) : null}
                    </div>
                    <p className="pb-5 text-sm leading-relaxed">{step}</p>
                  </li>
                ))}
              </ol>

              <div className="mt-2 border-t border-black/10 pt-4">
                <p className="flex items-center gap-2 text-xs font-semibold">
                  <span className={`size-2 rounded-full ${style.accent}`} />
                  Full prototype state
                </p>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                  <dt className="opacity-45">Variant</dt>
                  <dd className="text-right font-medium">{variant}</dd>
                  <dt className="opacity-45">Scenario</dt>
                  <dd className="text-right font-medium">{scenario.key}</dd>
                  <dt className="opacity-45">Persistence</dt>
                  <dd className="text-right font-medium">none</dd>
                  <dt className="opacity-45">Real people/data</dt>
                  <dd className="text-right font-medium">none</dd>
                </dl>
              </div>
            </div>
          </aside>
        </div>
      </div>
      <PrototypeSwitcher current={variant} />
    </div>
  );
}
