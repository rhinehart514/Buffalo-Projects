import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import { getProjectDomainDiagnostic } from "@/lib/projectTemplates";
import type {
  Builder,
  LaunchGoal,
  Milestone,
  Project,
  Vouch,
  WorkEntry,
} from "@/types/accelerator";

type ReadinessLevel = "Strong" | "Medium" | "Missing";
type GoalReadinessLevel = "Strong" | "Medium" | "Weak";

export interface ReadinessItem {
  label: string;
  level: ReadinessLevel;
  detail: string;
  why: string;
  evidence: string[];
  nextAction: string;
}

export interface GoalReadiness {
  goal: LaunchGoal;
  label: string;
  level: GoalReadinessLevel;
  detail: string;
  nextAction: string;
}

export function entriesForProject(entries: WorkEntry[], projectId: string) {
  return entries.filter((entry) => entry.projectId === projectId);
}

export function milestonesForProject(
  milestones: Milestone[],
  projectId: string,
) {
  return milestones.filter((milestone) => milestone.projectId === projectId);
}

export function vouchesForProject(vouches: Vouch[], projectId: string) {
  return vouches.filter(
    (vouch) => !vouch.projectId || vouch.projectId === projectId,
  );
}

export function deriveProofStatements({
  project,
  milestones,
  entries,
  vouches,
}: {
  project: Project;
  milestones: Milestone[];
  entries: WorkEntry[];
  vouches: Vouch[];
}) {
  if (project.proofStatements?.length) {
    return project.proofStatements;
  }

  const statements: string[] = [];
  if (project.projectUrl) {
    statements.push(
      "Shipped an inspectable project that reviewers can open and test.",
    );
  }
  if (
    project.githubRepoUrl ||
    entries.some((entry) => entry.source.startsWith("github"))
  ) {
    statements.push(
      "Connected implementation activity to the public project record.",
    );
  }
  if (sanitizeEvidenceUrls(project.evidenceBindings?.customUrls).length > 0) {
    statements.push(
      "Attached supporting artifacts so reviewers can inspect the surrounding work.",
    );
  }
  if (milestones.length > 0) {
    statements.push("Showed progress over time through milestone evidence.");
  }
  if (vouches.length > 0) {
    statements.push(
      "Collected third-party validation from someone who saw the work.",
    );
  }
  if (project.metricLabel && project.metricValue) {
    statements.push(
      `Reported a concrete outcome: ${project.metricValue} ${project.metricLabel}.`,
    );
  }
  return statements.length > 0
    ? statements
    : ["Clarified the project direction and started a project record."];
}

export function deriveReadiness({
  project,
  milestones,
  entries,
  vouches,
}: {
  project: Project;
  milestones: Milestone[];
  entries: WorkEntry[];
  vouches: Vouch[];
}): ReadinessItem[] {
  const githubEntryCount = entries.filter((entry) =>
    entry.source.startsWith("github"),
  ).length;
  const hasGitHubEvidence = Boolean(project.githubRepoUrl || githubEntryCount);
  const hasDemo = Boolean(project.projectUrl);
  const hasVisualEvidence = Boolean(project.coverImageUrl);
  const supportingEvidenceCount = sanitizeEvidenceUrls(
    project.evidenceBindings?.customUrls,
  ).length;
  const evidenceItemCount =
    (hasDemo ? 1 : 0) +
    (hasGitHubEvidence ? 1 : 0) +
    (hasVisualEvidence ? 1 : 0) +
    entries.length +
    supportingEvidenceCount;
  const hasEvidence = evidenceItemCount > 0;
  const hasSpecificContribution = Boolean(
    project.builderRole ||
      project.proofStatements?.some((statement) => statement.length >= 48) ||
      project.description?.length >= 80,
  );
  const skillEvidenceCount = project.skillEvidence?.length ?? 0;
  const primarySkillCount = project.primarySkills?.length ?? 0;
  const hasSkillProof = skillEvidenceCount > 0;
  const hasOutcome = Boolean(
    (project.metricLabel && project.metricValue) ||
      entries.some(
        (entry) =>
          (entry.annotation?.length ?? 0) >= 80 || entry.title.length >= 80,
      ) ||
      milestones.some(
        (milestone) =>
          Boolean(milestone.metric) ||
          milestone.shipped.length > 0 ||
          milestone.learned.length > 0,
      ),
  );
  const isShareable =
    project.privacy === "public" || project.privacy === "link";
  const domainDiagnostic = getProjectDomainDiagnostic(project);

  const items: ReadinessItem[] = [
    {
      label: "Clarity",
      level: project.title && project.description ? "Strong" : "Missing",
      detail: project.description
        ? "The page explains what is being built."
        : "Add a short description so reviewers understand the project quickly.",
      why: "Reviewers need the project, role, and purpose before they can trust the evidence.",
      evidence: [
        project.title ? `Name: ${project.title}` : "Name present",
        project.description ? "Description present" : "",
        project.builderRole ? `Role: ${project.builderRole}` : "",
      ].filter(Boolean),
      nextAction: project.description
        ? "Tighten the description around the problem, user, and outcome."
        : "Write one direct sentence explaining what the project does.",
    },
    {
      label: "Evidence",
      level: hasEvidence ? "Strong" : "Missing",
      detail: hasEvidence
        ? "At least one inspectable evidence item is linked."
        : "Add a demo, repo, screenshot, doc, metric, or work entry.",
      why: "Claims become credible when another person can inspect the underlying work.",
      evidence: [
        hasDemo ? "Live demo linked" : "",
        project.githubRepoUrl ? "GitHub repo linked" : "",
        hasVisualEvidence ? "Visual evidence attached" : "",
        supportingEvidenceCount > 0
          ? `${supportingEvidenceCount} supporting link${supportingEvidenceCount === 1 ? "" : "s"}`
          : "",
        entries.length > 0
          ? `${entries.length} evidence item${entries.length === 1 ? "" : "s"}`
          : "",
      ].filter(Boolean),
      nextAction:
        evidenceItemCount > 1
          ? "Tie the strongest evidence item to a specific outcome, skill, or witness."
          : hasEvidence
            ? "Add a second evidence item so the page is not dependent on one link."
            : "Attach the strongest inspectable artifact: demo, repo, screenshot, or work note.",
    },
    {
      label: "Specificity",
      level: hasSpecificContribution ? "Strong" : "Missing",
      detail: hasSpecificContribution
        ? "The project includes a concrete contribution or role signal."
        : "Replace broad claims with specific actions, decisions, constraints, or outcomes.",
      why: "Specific project claims tell reviewers what the student actually did instead of asking them to infer it.",
      evidence: [
        project.builderRole ? `Role: ${project.builderRole}` : "",
        project.proofStatements?.[0] ? "What-this-shows statement present" : "",
        project.description && project.description.length >= 80
          ? "Detailed description present"
          : "",
      ].filter(Boolean),
      nextAction:
        "Add one concrete contribution: what you did, what changed, and how you know.",
    },
    ...(domainDiagnostic
      ? [
          {
            label: domainDiagnostic.label,
            level: domainDiagnostic.passed ? "Strong" : "Missing",
            detail: domainDiagnostic.detail,
            why: domainDiagnostic.why,
            evidence: domainDiagnostic.evidence,
            nextAction: domainDiagnostic.nextAction,
          } satisfies ReadinessItem,
        ]
      : []),
    {
      label: "Recency",
      level:
        milestones.length > 0 || project.lastActiveAt ? "Medium" : "Missing",
      detail:
        milestones.length > 0
          ? "The project has a milestone-backed progress record."
          : project.lastActiveAt
            ? "The project has an activity timestamp."
            : "Add a recent milestone or evidence item.",
      why: "Recent motion tells reviewers this is live work, not an abandoned profile entry.",
      evidence: [
        milestones.length > 0
          ? `${milestones.length} milestone${milestones.length === 1 ? "" : "s"}`
          : "",
        project.lastActiveAt
          ? `Updated ${new Date(project.lastActiveAt).toLocaleDateString("en-US")}`
          : "",
      ].filter(Boolean),
      nextAction:
        milestones.length > 0 || project.lastActiveAt
          ? "Add one milestone that explains what changed and what comes next."
          : "Log the most recent shipped change or decision.",
    },
    {
      label: "Skill evidence",
      level: hasSkillProof
        ? "Strong"
        : primarySkillCount > 0
          ? "Medium"
          : "Missing",
      detail: hasSkillProof
        ? "Skills are backed by specific evidence."
        : primarySkillCount > 0
          ? "Skills are listed, but they need evidence."
          : "Add skills and connect each one to project evidence.",
      why: "Skills are more credible when each one maps to an artifact, contribution, or decision.",
      evidence: [
        hasSkillProof
          ? `${skillEvidenceCount} backed skill${skillEvidenceCount === 1 ? "" : "s"}`
          : "",
        !hasSkillProof && primarySkillCount > 0
          ? `${primarySkillCount} skill tag${primarySkillCount === 1 ? "" : "s"}`
          : "",
      ].filter(Boolean),
      nextAction: hasSkillProof
        ? "Attach each remaining skill to a project action or artifact."
        : "For one skill, add the project action or artifact that shows it.",
    },
    {
      label: "Outcome evidence",
      level: hasOutcome ? "Strong" : "Missing",
      detail: hasOutcome
        ? "The project includes an outcome, signal, or learning."
        : "Add one outcome, even if small.",
      why: "A project is stronger when reviewers can see what changed because the work happened.",
      evidence: [
        project.metricValue && project.metricLabel
          ? `${project.metricValue} ${project.metricLabel}`
          : "",
        entries.some((entry) => entry.annotation)
          ? "Work entry annotation present"
          : "",
        milestones.some((milestone) => milestone.metric)
          ? "Milestone metric present"
          : "",
      ].filter(Boolean),
      nextAction:
        "Add one signal: first user, demo shown, feedback received, issue solved, time saved, or lesson learned.",
    },
    {
      label: "External validation",
      level: vouches.length > 0 ? "Strong" : "Missing",
      detail:
        vouches.length > 0
          ? "The project has a vouch or validation signal."
          : "Ask a user, mentor, classmate, or collaborator to vouch.",
      why: "A vouch makes the page feel less self-reported.",
      evidence:
        vouches.length > 0
          ? [`${vouches.length} witness${vouches.length === 1 ? "" : "es"}`]
          : [],
      nextAction:
        vouches.length > 0
          ? "Add context on what the witness saw you do."
          : "Request one vouch from someone who saw the work happen.",
    },
    {
      label: "Send readiness",
      level: isShareable ? "Medium" : "Missing",
      detail: isShareable
        ? "The profile can be shared outside the app."
        : "Publish the project or set it to link-only before sending.",
      why: "Projects only create leverage when they can travel with an application or intro.",
      evidence: isShareable ? [`Visibility: ${project.privacy}`] : [],
      nextAction: isShareable
        ? "Send the profile link with a paragraph tied to this evidence."
        : "Set visibility to link-only or public when the page is ready.",
    },
  ];

  return items;
}

export function nextBestAction(items: ReadinessItem[]) {
  const missing = items.find((item) => item.level === "Missing");
  if (missing) {
    return missing.nextAction;
  }
  const medium = items.find((item) => item.level === "Medium");
  return medium?.nextAction ?? "Share the page and watch for useful signals.";
}

function hasStrong(items: ReadinessItem[], label: string) {
  return items.some((item) => item.label === label && item.level === "Strong");
}

function hasMediumOrStrong(items: ReadinessItem[], label: string) {
  return items.some(
    (item) =>
      item.label === label &&
      (item.level === "Strong" || item.level === "Medium"),
  );
}

function levelFromScore(score: number): GoalReadinessLevel {
  if (score >= 4) {
    return "Strong";
  }
  if (score >= 2) {
    return "Medium";
  }
  return "Weak";
}

export function deriveGoalReadiness({
  project,
  readiness,
  milestones,
  entries,
  vouches,
}: {
  project: Project;
  readiness: ReadinessItem[];
  milestones: Milestone[];
  entries: WorkEntry[];
  vouches: Vouch[];
}): GoalReadiness[] {
  const hasDemo = Boolean(project.projectUrl);
  const hasRepo = Boolean(project.githubRepoUrl);
  const hasMetric = Boolean(project.metricLabel && project.metricValue);
  const hasAsk = Boolean(project.currentAsk?.trim());
  const isShareable =
    project.privacy === "public" || project.privacy === "link";
  const hasRecentMotion =
    milestones.length > 0 ||
    entries.length > 0 ||
    Boolean(project.lastActiveAt);

  const baseScore =
    (hasMediumOrStrong(readiness, "Clarity") ? 1 : 0) +
    (hasStrong(readiness, "Evidence") ? 1 : 0) +
    (isShareable ? 1 : 0);

  return [
    {
      goal: "mentor",
      label: "Mentor outreach",
      level: levelFromScore(baseScore + (hasRecentMotion ? 1 : 0)),
      detail: "Needs a clear ask, visible artifact, and recent motion.",
      nextAction: hasAsk
        ? "Generate a mentor message and send a tracked direct link."
        : "Add a specific mentor ask before sending.",
    },
    {
      goal: "internship",
      label: "Internship application",
      level: levelFromScore(
        baseScore + (hasRepo ? 1 : 0) + (vouches.length > 0 ? 1 : 0),
      ),
      detail: "Needs technical evidence, reviewer-friendly context, and trust.",
      nextAction: hasRepo
        ? "Attach the application paragraph to a tracked project link."
        : "Add repo evidence or an implementation note before outreach.",
    },
    {
      goal: "grant",
      label: "Grant application",
      level: levelFromScore(
        baseScore + (hasMetric ? 1 : 0) + (milestones.length > 0 ? 1 : 0),
      ),
      detail:
        "Needs outcome evidence, progress, and a concrete public artifact.",
      nextAction: hasMetric
        ? "Package the grant summary with a tracked application link."
        : "Add one outcome metric before sharing with grant reviewers.",
    },
    {
      goal: "accelerator",
      label: "Founder program",
      level: levelFromScore(
        baseScore +
          (hasDemo ? 1 : 0) +
          (hasMetric || vouches.length > 0 ? 1 : 0),
      ),
      detail: "Needs a demo, evidence of motion, and a reason to believe.",
      nextAction: hasDemo
        ? "Send the founder-program blurb with the demo link first."
        : "Add a working demo or traction artifact before applying.",
    },
    {
      goal: "users",
      label: "User share",
      level: levelFromScore(
        (hasDemo ? 2 : 0) + (isShareable ? 1 : 0) + (hasAsk ? 1 : 0),
      ),
      detail: "Needs a demo, clear audience, and a next action.",
      nextAction: hasDemo
        ? "Share the demo link and watch demo clicks."
        : "Add a live URL before sharing with users.",
    },
    {
      goal: "collaborators",
      label: "Collaborators",
      level: levelFromScore(
        baseScore +
          (hasAsk ? 1 : 0) +
          ((project.openRoles?.length ?? 0) > 0 ? 1 : 0),
      ),
      detail: "Needs a visible project, clear ask, and role-shaped needs.",
      nextAction:
        (project.openRoles?.length ?? 0) > 0
          ? "Send the project link to one specific collaborator role."
          : "Add the role or help you want before sending.",
    },
  ];
}

export function deriveApplicationAssets({
  builder,
  project,
  proofStatements,
}: {
  builder: Builder;
  project: Project;
  proofStatements: string[];
}) {
  const projectName = project.title || "this project";
  const firstProof =
    proofStatements[0] ?? "built and documented a real project";
  return {
    resumeBullet:
      project.applicationAssets?.resumeBullet ??
      `Built ${projectName}, ${firstProof.charAt(0).toLowerCase()}${firstProof.slice(1)}`,
    linkedinDescription:
      project.applicationAssets?.linkedinDescription ??
      `${builder.name} is building ${projectName}. ${project.description || firstProof}`,
    internshipParagraph:
      project.applicationAssets?.internshipParagraph ??
      `I would use ${projectName} to show my ability to move from idea to artifact. ${firstProof}`,
    grantSummary:
      project.applicationAssets?.grantSummary ??
      `${projectName} is an active project with documented evidence, milestones, and a public page.`,
    founderProgramBlurb:
      project.applicationAssets?.founderProgramBlurb ??
      `${projectName} shows the builder can ship, document progress, and expose work to review.`,
    coldEmailSnippet:
      project.applicationAssets?.coldEmailSnippet ??
      `I am building ${projectName} and put together a short page showing what has shipped and why the work matters.`,
    interviewTalkingPoints: project.applicationAssets
      ?.interviewTalkingPoints ?? [
      `What problem ${projectName} solves`,
      "The implementation choices and tradeoffs",
      "What evidence shows the project is real",
      "What changed after feedback or usage",
    ],
  };
}

export interface InterviewDefensePack {
  tellMeAbout: string;
  architectureExplanation: string;
  technicalTradeoffs: string;
  productDecisions: string;
  failureLearningStory: string;
  starStories: string[];
  likelyReviewerQuestions: string[];
  whatWouldYouDoDifferently: string;
}

export function deriveInterviewDefensePack({
  project,
  milestones,
  entries,
  vouches,
  proofStatements,
}: {
  project: Project;
  milestones: Milestone[];
  entries: WorkEntry[];
  vouches: Vouch[];
  proofStatements: string[];
}): InterviewDefensePack {
  const projectName = project.title || "this project";
  const hasGitHub =
    project.githubRepoUrl ||
    entries.some((entry) => entry.source.startsWith("github"));
  const hasMetric = project.metricLabel && project.metricValue;
  const hasDemo = !!project.projectUrl;
  const hasVouches = vouches.length > 0;
  const hasMilestones = milestones.length > 0;

  // Extract skills and evidence for context
  const skills = project.primarySkills ?? [];
  const skillEvidence = project.skillEvidence ?? [];

  // Tell me about this project
  const tellMeAbout =
    proofStatements.length > 0
      ? proofStatements.join(" ")
      : `${projectName} is a project I built to solve a real problem. ${project.description || "I documented my progress and shipped something inspectable."}`;

  // Architecture explanation
  let architectureExplanation = "";
  if (hasGitHub) {
    const languages = skillEvidence
      .filter((se) => se.source === "github")
      .map((se) => se.skill)
      .slice(0, 3);
    architectureExplanation =
      languages.length > 0
        ? `${projectName} is built with ${languages.join(", ")}. ${project.description ? `The core focus is ${project.description.toLowerCase()}.` : "I chose this stack based on the problem requirements and my goal to ship quickly while maintaining code quality."}`
        : `${projectName} has a connected codebase that reviewers can inspect. The architecture reflects practical decisions about what would let me ship and iterate.`;
  } else {
    architectureExplanation =
      skills.length > 0
        ? `${projectName} uses ${skills.slice(0, 3).join(", ")}. I made architecture decisions based on what the problem required and what I could execute well.`
        : `I made architecture decisions for ${projectName} based on what would let me ship something real and iterate from feedback.`;
  }

  // Technical tradeoffs
  let technicalTradeoffs = "";
  if (hasGitHub && hasMilestones) {
    technicalTradeoffs = `I prioritized shipping over perfection. The milestone record shows I made progress incrementally rather than overengineering. The codebase is inspectable, so reviewers can see the actual implementation, not just claims.`;
  } else if (hasGitHub) {
    technicalTradeoffs = `I balanced speed with maintainability. The code is public and inspectable, so I made decisions I could defend. I focused on getting something working before optimizing.`;
  } else if (hasMilestones) {
    technicalTradeoffs = `My milestones show I made incremental progress and adjusted based on what I learned. I traded moving fast over having a perfect plan upfront.`;
  } else {
    technicalTradeoffs = `I focused on shipping something real over planning something perfect. The tradeoffs I made were about getting to a working state quickly so I could learn from real usage.`;
  }

  // Product decisions
  let productDecisions = "";
  if (hasMetric) {
    productDecisions = `I measured success by ${project.metricValue} ${project.metricLabel}. That metric drove my decisions about what to build and what to cut. I focused on the features that would move that number.`;
  } else if (hasVouches) {
    productDecisions = `I validated product decisions through external feedback. ${vouches.length > 1 ? `I collected ${vouches.length} vouches from people who saw the work.` : "I got a vouch from someone who saw the work."} This helped me know I was building something useful.`;
  } else if (hasDemo) {
    productDecisions = `I prioritized having a working demo so I could show, not tell. Product decisions came from what I needed to ship something inspectable.`;
  } else {
    productDecisions = `I focused on building something I could prove exists. Product decisions came from what I could actually execute and ship.`;
  }

  // Failure/learning story
  let failureLearningStory = "";
  if (hasMilestones && milestones.length >= 2) {
    failureLearningStory = `The project evolved through ${milestones.length} milestones. Early on, I had to adjust my approach based on what I learned. The milestone record shows I didn't get everything right the first time, but I kept shipping and improving.`;
  } else if (hasVouches) {
    failureLearningStory = `I learned from feedback. Getting external validation meant hearing what worked and what didn't. I adjusted based on what users and reviewers actually said, not just what I assumed.`;
  } else {
    failureLearningStory = `I learned that shipping something imperfect teaches more than planning something perfect. The project taught me to focus on what I could prove rather than what I could claim.`;
  }

  // STAR stories
  const starStories: string[] = [];
  if (hasDemo) {
    starStories.push(
      `Situation: I needed to build ${projectName}. Task: Ship something inspectable. Action: I built and deployed a working demo. Result: The project is live and reviewers can test it.`,
    );
  }
  if (hasGitHub) {
    starStories.push(
      `Situation: I wanted to prove technical ability. Task: Make the implementation transparent. Action: I connected my codebase and documented progress. Result: Reviewers can inspect the actual code.`,
    );
  }
  if (hasMetric) {
    starStories.push(
      `Situation: I needed to show impact. Task: Define and track a meaningful metric. Action: I measured ${project.metricLabel}. Result: Achieved ${project.metricValue} ${project.metricLabel}.`,
    );
  }
  if (hasVouches) {
    starStories.push(
      `Situation: I needed external validation. Task: Get someone who saw the work to vouch. Action: I asked for feedback and collected ${vouches.length} vouch${vouches.length > 1 ? "es" : ""}. Result: Third-party validation of the work.`,
    );
  }
  if (starStories.length === 0) {
    starStories.push(
      `Situation: I wanted to build something real. Task: Ship a documented project. Action: I created ${projectName} and documented my progress. Result: A page showing what I actually built.`,
    );
  }

  // Likely reviewer questions
  const likelyReviewerQuestions: string[] = [
    `Why did you build ${projectName}?`,
  ];
  if (hasGitHub) {
    likelyReviewerQuestions.push("Walk me through the codebase structure.");
  }
  if (hasDemo) {
    likelyReviewerQuestions.push("Can you demo the main user flow?");
  }
  if (hasMetric) {
    likelyReviewerQuestions.push(
      `How did you decide to track ${project.metricLabel}?`,
    );
  }
  if (hasMilestones) {
    likelyReviewerQuestions.push("How did the project evolve over time?");
  }
  likelyReviewerQuestions.push("What was the hardest part?");
  likelyReviewerQuestions.push("What would you change if you started over?");

  // What would you do differently
  let whatWouldYouDoDifferently = "";
  if (hasMilestones && milestones.length >= 3) {
    whatWouldYouDoDifferently = `Looking at the ${milestones.length} milestones, I would have scoped earlier work more tightly. I learned what actually mattered by shipping, and I would apply that focus from day one next time.`;
  } else if (hasMetric) {
    whatWouldYouDoDifferently = `I would define the success metric earlier. Knowing I was tracking ${project.metricLabel} helped me prioritize, but I could have been more metric-driven from the start.`;
  } else if (hasVouches) {
    whatWouldYouDoDifferently = `I would get external feedback earlier. The vouches I collected taught me things I wouldn't have figured out alone.`;
  } else {
    whatWouldYouDoDifferently = `I would ship a smaller version faster. The best way to learn what to build is to ship something and see how people react.`;
  }

  return {
    tellMeAbout,
    architectureExplanation,
    technicalTradeoffs,
    productDecisions,
    failureLearningStory,
    starStories,
    likelyReviewerQuestions,
    whatWouldYouDoDifferently,
  };
}
