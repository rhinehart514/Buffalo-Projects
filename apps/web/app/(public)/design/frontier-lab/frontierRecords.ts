export type Lens = "network" | "projects" | "signals";
export type SignalId = "arca" | "franklin" | "cohort" | "foundry";

export interface NetworkSignal {
  id: SignalId;
  label: string;
  kind: string;
  location: string;
  activity: string;
  source: string;
  confidence: string;
  updated: string;
  href: string;
  nextAction: {
    title: string;
    detail: string;
    label: string;
  };
  position: { x: string; y: string };
}

export const SIGNALS = [
  {
    id: "arca",
    label: "ARCA",
    kind: "Organization",
    location: "West Side",
    activity: "10 current openings",
    source: "Organization career source",
    confidence: "Source-backed",
    updated: "2h ago",
    href: "/organizations/arca",
    nextAction: {
      title: "Review the ten sourced openings",
      detail: "Check the current roles before matching them to a Project.",
      label: "Review Organization",
    },
    position: { x: "68%", y: "33%" },
  },
  {
    id: "franklin",
    label: "469 Franklin",
    kind: "Space",
    location: "Allentown",
    activity: "Operator confirmation pending",
    source: "Owner-submitted record",
    confidence: "Confirmation needed",
    updated: "Today",
    href: "/spaces/469-franklin",
    nextAction: {
      title: "Confirm the operating room",
      detail: "Owner confirmation is the next publication boundary.",
      label: "Review Space draft",
    },
    position: { x: "45%", y: "48%" },
  },
  {
    id: "cohort",
    label: "Open Cohort",
    kind: "Project",
    location: "Buffalo",
    activity: "Interest registration open",
    source: "Buffalo Projects",
    confidence: "First-party",
    updated: "Current",
    href: "/open-cohort",
    nextAction: {
      title: "Turn registration into a working session",
      detail: "Set the room, rhythm, and first useful result.",
      label: "Open Cohort",
    },
    position: { x: "58%", y: "69%" },
  },
  {
    id: "foundry",
    label: "The Foundry",
    kind: "Organization",
    location: "East Side",
    activity: "Builder resource signal",
    source: "Public organization source",
    confidence: "Observed",
    updated: "1d ago",
    href: "/organizations",
    nextAction: {
      title: "Verify the resource signal",
      detail: "Attach a current source before it changes a Project.",
      label: "Browse Organizations",
    },
    position: { x: "77%", y: "58%" },
  },
] as const satisfies readonly NetworkSignal[];

export const LENS_COPY: Record<
  Lens,
  { eyebrow: string; title: string; detail: string }
> = {
  network: {
    eyebrow: "Network lens / Buffalo, NY",
    title: "See where it connects.",
    detail:
      "The Map is one way into the system: Projects, organizations, Spaces, and openings resolve around the selected actor.",
  },
  projects: {
    eyebrow: "Project system / Active work",
    title: "Move the Project.",
    detail:
      "Keep the objective, people, decisions, proof, and next consequential action in one operating record.",
  },
  signals: {
    eyebrow: "Source intelligence / Attached evidence",
    title: "Know what changed.",
    detail:
      "Claims stay attached to their source, freshness, confidence, and the Project they can change.",
  },
};

export const LENS_LABELS: Record<Lens, string> = {
  projects: "Projects",
  signals: "Intelligence",
  network: "Map",
};

export function findSignal(signalId: SignalId): NetworkSignal {
  return SIGNALS.find((signal) => signal.id === signalId) ?? SIGNALS[0];
}
