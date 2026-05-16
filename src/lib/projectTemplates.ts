import type { Project, ProjectCategory } from "@/types/accelerator";

export type ProjectTemplateId =
  | "software"
  | "design"
  | "research"
  | "ai-workflow"
  | "business"
  | "community";

export interface ProjectTemplate {
  id: ProjectTemplateId;
  category: ProjectCategory;
  label: string;
  shortLabel: string;
  audience: string;
  description: string;
  defaultRole: string;
  titlePlaceholder: string;
  descriptionPlaceholder: string;
  proofPlaceholder: string;
  evidencePlaceholder: string;
  evidenceExamples: string[];
  skillExamples: string[];
  domainCheck: {
    label: string;
    strongDetail: string;
    missingDetail: string;
    why: string;
    nextAction: string;
    keywords: string[];
    urlKeywords: string[];
  };
}

type ProjectTemplateDiagnostic = {
  template: ProjectTemplate;
  label: string;
  passed: boolean;
  detail: string;
  why: string;
  nextAction: string;
  evidence: string[];
};

const CATEGORY_ALIASES: Partial<Record<string, ProjectTemplateId>> = {
  "ai workflow": "ai-workflow",
  ai: "ai-workflow",
  automation: "ai-workflow",
  creative: "design",
  indie: "software",
  nonprofit: "community",
  "open source": "software",
  "open-source": "software",
  service: "business",
  services: "business",
  "small business": "business",
  "small-business": "business",
  startup: "business",
};

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: "software",
    category: "software",
    label: "Software project",
    shortLabel: "Software",
    audience: "Recruiters and technical reviewers",
    description: "Apps, developer tools, automations, and shipped code.",
    defaultRole: "Builder",
    titlePlaceholder: "CampusCart",
    descriptionPlaceholder:
      "What does the product do, who uses it, and what can a reviewer inspect first?",
    proofPlaceholder:
      "Example: I built the working flow, connected auth/data, and can explain the tradeoffs.",
    evidencePlaceholder:
      "Paste a repo, demo, architecture note, or screenshot URL",
    evidenceExamples: [
      "Live demo",
      "GitHub repo",
      "Architecture note",
      "Commit history",
    ],
    skillExamples: ["React", "Firebase", "Product engineering", "Debugging"],
    domainCheck: {
      label: "Technical decisions",
      strongDetail:
        "The project includes inspectable technical evidence or implementation choices.",
      missingDetail:
        "Software projects need a repo, demo, architecture note, or tradeoff so reviewers can inspect the build.",
      why: "Technical reviewers need to see how the project works, not only what it claims to do.",
      nextAction:
        "Add a repo, architecture note, or short tradeoff explaining the implementation.",
      keywords: [
        "api",
        "architecture",
        "backend",
        "database",
        "firebase",
        "frontend",
        "implementation",
        "react",
        "repo",
        "stack",
        "technical",
      ],
      urlKeywords: ["github.com", "gitlab.com", "vercel.app", "stackblitz.com"],
    },
  },
  {
    id: "design",
    category: "design",
    label: "Design project",
    shortLabel: "Design",
    audience: "Design reviewers and product teams",
    description:
      "UX flows, prototypes, research-backed redesigns, and visual systems.",
    defaultRole: "Designer",
    titlePlaceholder: "ClubJoin Redesign",
    descriptionPlaceholder:
      "What user problem did you redesign, what changed, and what should reviewers inspect?",
    proofPlaceholder:
      "Example: I found signup friction, redesigned the flow, and tested the prototype with students.",
    evidencePlaceholder:
      "Paste a Figma, prototype, before/after, research note, or usability result URL",
    evidenceExamples: [
      "Figma prototype",
      "Before/after screens",
      "Interview notes",
      "Usability feedback",
    ],
    skillExamples: [
      "UX research",
      "Product design",
      "Visual design",
      "Prototyping",
    ],
    domainCheck: {
      label: "Design process",
      strongDetail:
        "The project shows process evidence such as prototypes, before/after screens, or user feedback.",
      missingDetail:
        "Design projects need process evidence, not only a final screenshot.",
      why: "Reviewers need to understand the problem, decisions, and how the design improved.",
      nextAction:
        "Add a prototype, before/after screenshot, or user feedback note.",
      keywords: [
        "before",
        "figma",
        "flow",
        "prototype",
        "screen",
        "usability",
        "user feedback",
        "user interview",
        "wireframe",
      ],
      urlKeywords: ["figma.com", "framer.com", "maze.co"],
    },
  },
  {
    id: "research",
    category: "research",
    label: "Research project",
    shortLabel: "Research",
    audience: "Faculty, labs, fellowships, and research programs",
    description: "Questions, methods, datasets, findings, posters, and papers.",
    defaultRole: "Researcher",
    titlePlaceholder: "Dorm Energy Study",
    descriptionPlaceholder:
      "What question did you study, how did you collect evidence, and what did you find?",
    proofPlaceholder:
      "Example: I designed the method, collected observations, and turned findings into a poster.",
    evidencePlaceholder:
      "Paste a poster, paper, dataset, method note, advisor feedback, or chart URL",
    evidenceExamples: [
      "Research poster",
      "Dataset",
      "Method notes",
      "Advisor feedback",
    ],
    skillExamples: [
      "Research design",
      "Data analysis",
      "Scientific communication",
      "Synthesis",
    ],
    domainCheck: {
      label: "Method and findings",
      strongDetail:
        "The project includes research evidence such as method, dataset, poster, paper, or findings.",
      missingDetail:
        "Research projects need a question, method, and inspectable findings.",
      why: "Research credibility comes from the method and evidence trail behind the conclusion.",
      nextAction:
        "Add the method, dataset, poster, paper, or one chart from the findings.",
      keywords: [
        "advisor",
        "chart",
        "data",
        "dataset",
        "findings",
        "method",
        "paper",
        "poster",
        "question",
        "research",
      ],
      urlKeywords: [
        "docs.google.com",
        "drive.google.com",
        "notion.site",
        "osf.io",
      ],
    },
  },
  {
    id: "ai-workflow",
    category: "ai-workflow",
    label: "AI workflow",
    shortLabel: "AI workflow",
    audience: "Operators, teams, and AI workflow reviewers",
    description:
      "Prompt chains, process automations, before/after outputs, and time saved.",
    defaultRole: "Workflow builder",
    titlePlaceholder: "ClubOps Assistant",
    descriptionPlaceholder:
      "What repeated work did you automate, which tools are involved, and what changed after?",
    proofPlaceholder:
      "Example: I mapped a repeated admin task, built the workflow, and reduced recap time from 45 minutes to 10.",
    evidencePlaceholder:
      "Paste a workflow diagram, prompt notes, before/after output, Loom, or template URL",
    evidenceExamples: [
      "Workflow diagram",
      "Before/after output",
      "Prompt notes",
      "Time-saved estimate",
    ],
    skillExamples: [
      "AI workflow design",
      "Prompting",
      "Operations",
      "Process improvement",
    ],
    domainCheck: {
      label: "Workflow before/after",
      strongDetail:
        "The project shows the workflow, tools, outputs, or before/after improvement.",
      missingDetail:
        "AI workflow projects need the process and before/after output, not just the tool list.",
      why: "Reviewers need to see that the workflow reliably changes a repeated task.",
      nextAction:
        "Add a workflow diagram, before/after output, prompt notes, or time-saved estimate.",
      keywords: [
        "ai",
        "automation",
        "before",
        "follow-up",
        "output",
        "prompt",
        "recap",
        "time saved",
        "tool",
        "workflow",
      ],
      urlKeywords: ["loom.com", "make.com", "zapier.com", "n8n.io"],
    },
  },
  {
    id: "business",
    category: "business",
    label: "Business project",
    shortLabel: "Business",
    audience: "Entrepreneurship programs, operators, and local partners",
    description: "Pop-ups, services, customer tests, revenue, and operations.",
    defaultRole: "Operator",
    titlePlaceholder: "Campus Coffee Pop-Up",
    descriptionPlaceholder:
      "What offer did you test, who bought or used it, and what signal did you learn from?",
    proofPlaceholder:
      "Example: I created the offer, served 42 customers, and changed operations after feedback.",
    evidencePlaceholder:
      "Paste photos, menu, order count, revenue summary, review, or customer feedback URL",
    evidenceExamples: [
      "Customer photos",
      "Order count",
      "Revenue summary",
      "Feedback screenshots",
    ],
    skillExamples: ["Operations", "Customer discovery", "Sales", "Iteration"],
    domainCheck: {
      label: "Customer or revenue signal",
      strongDetail:
        "The project includes customer, revenue, operations, or feedback evidence.",
      missingDetail:
        "Business projects need a real customer, operational, or revenue signal.",
      why: "A business project is credible when there is evidence of demand, fulfillment, or learning.",
      nextAction:
        "Add one customer signal: orders, revenue, pricing sheet, review, or feedback screenshot.",
      keywords: [
        "customer",
        "feedback",
        "fulfillment",
        "menu",
        "operations",
        "order",
        "pricing",
        "revenue",
        "sales",
      ],
      urlKeywords: [
        "squareup.com",
        "stripe.com",
        "shopify.com",
        "instagram.com",
      ],
    },
  },
  {
    id: "community",
    category: "community",
    label: "Community project",
    shortLabel: "Community",
    audience: "Campus leaders, grant reviewers, and ecosystem partners",
    description:
      "Events, resources, local programs, participation, and outcomes.",
    defaultRole: "Organizer",
    titlePlaceholder: "AI Study Night",
    descriptionPlaceholder:
      "What community need did you organize around, who participated, and what happened after?",
    proofPlaceholder:
      "Example: I organized a practical AI tools night, brought 37 students, and published follow-up resources.",
    evidencePlaceholder:
      "Paste an event flyer, attendance count, resource deck, photos, or participant feedback URL",
    evidenceExamples: [
      "Event flyer",
      "Attendance count",
      "Resource deck",
      "Participant feedback",
    ],
    skillExamples: [
      "Community building",
      "Facilitation",
      "Communication",
      "Operations",
    ],
    domainCheck: {
      label: "Participation signal",
      strongDetail:
        "The project includes participation, resource, facilitation, or community feedback evidence.",
      missingDetail:
        "Community projects need evidence that people showed up, used the resource, or responded.",
      why: "Community work is credible when participation and follow-through are visible.",
      nextAction:
        "Add an event artifact, attendance count, resource deck, photo, or participant quote.",
      keywords: [
        "attendance",
        "attended",
        "community",
        "event",
        "facilitated",
        "feedback",
        "flyer",
        "participant",
        "resource",
        "workshop",
      ],
      urlKeywords: [
        "lu.ma",
        "eventbrite.com",
        "instagram.com",
        "docs.google.com",
      ],
    },
  },
];

const TEMPLATE_BY_ID = new Map(
  PROJECT_TEMPLATES.map((template) => [template.id, template]),
);

export function getProjectTemplate(id?: string | null): ProjectTemplate {
  return (
    TEMPLATE_BY_ID.get(normalizeTemplateId(id) ?? "software") ??
    PROJECT_TEMPLATES[0]!
  );
}

export function getProjectTemplateByCategory(
  category?: string | null,
): ProjectTemplate | null {
  const id = normalizeTemplateId(category);
  return id ? (TEMPLATE_BY_ID.get(id) ?? null) : null;
}

export function normalizeTemplateId(
  value?: string | null,
): ProjectTemplateId | null {
  if (!value) {
    return null;
  }
  const normalized = value.trim().toLowerCase().replace(/[_/]+/g, "-");
  const compact = normalized.replace(/\s+/g, "-");
  if (TEMPLATE_BY_ID.has(compact as ProjectTemplateId)) {
    return compact as ProjectTemplateId;
  }
  return CATEGORY_ALIASES[normalized] ?? CATEGORY_ALIASES[compact] ?? null;
}

function includesAny(value: string, needles: string[]) {
  return needles.some((needle) => value.includes(needle));
}

function projectUrls(project: Project) {
  return [
    project.projectUrl,
    project.githubRepoUrl,
    project.coverImageUrl,
    ...(project.evidenceBindings?.customUrls ?? []),
  ]
    .filter((url): url is string => Boolean(url))
    .map((url) => url.toLowerCase());
}

export function getProjectDomainDiagnostic(
  project: Project,
): ProjectTemplateDiagnostic | null {
  const template = getProjectTemplateByCategory(project.category);
  if (!template) {
    return null;
  }

  const text = [
    project.title,
    project.description,
    project.currentAsk,
    ...(project.proofStatements ?? []),
    project.metricLabel,
    project.metricValue,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const urls = projectUrls(project);
  const evidence: string[] = [];

  if (includesAny(text, template.domainCheck.keywords)) {
    evidence.push(`${template.shortLabel} language present`);
  }
  if (urls.some((url) => includesAny(url, template.domainCheck.urlKeywords))) {
    evidence.push(`${template.shortLabel} artifact linked`);
  }
  if (template.id === "software" && project.githubRepoUrl) {
    evidence.push("Repo linked");
  }
  if (template.id === "design" && project.coverImageUrl) {
    evidence.push("Visual artifact attached");
  }
  if (
    template.id === "business" &&
    project.metricLabel &&
    project.metricValue
  ) {
    evidence.push("Metric attached");
  }
  if (
    template.id === "community" &&
    (project.metricLabel ||
      text.includes("attended") ||
      text.includes("participant"))
  ) {
    evidence.push("Participation signal present");
  }

  const passed = evidence.length > 0;
  return {
    template,
    label: template.domainCheck.label,
    passed,
    detail: passed
      ? template.domainCheck.strongDetail
      : template.domainCheck.missingDetail,
    why: template.domainCheck.why,
    nextAction: template.domainCheck.nextAction,
    evidence,
  };
}
