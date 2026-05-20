import type { Metadata } from "next";

import { ProjectPage } from "../../b/[handle]/[project]/ProjectPage";

import type { Builder, Project, Vouch, WorkEntry } from "@/types/accelerator";
import { getSiteUrl } from "@/utils/env";

export const metadata: Metadata = {
  title: "AI Study Night - Community Project Example - Buffalo Projects",
  description:
    "A non-technical Buffalo Projects example showing how a student community project becomes an inspectable project page.",
};

const builderCreatedAt = new Date("2026-04-20T12:00:00.000Z");
const projectUpdatedAt = new Date("2026-05-10T18:00:00.000Z");

const builder: Builder = {
  uid: "example-community-builder",
  name: "Maya Chen",
  handle: "maya-chen",
  email: "maya@example.com",
  track: "builder",
  role: "builder",
  mode: "solo",
  schoolName: "State University",
  major: "Communication",
  targetRoles: ["Community programs", "AI operations", "Student leadership"],
  availability: "internship",
  tags: ["community", "ai-workflow", "campus"],
  privacy: "public",
  showInDirectory: true,
  logVisible: true,
  oneLiner:
    "Student organizer turning practical AI learning into visible campus momentum.",
  bio: "Maya organizes hands-on programs that help classmates use AI tools for research, writing, and project work.",
  socialLinks: {
    website: "/example/community",
  },
  createdAt: builderCreatedAt,
  lastActiveAt: projectUpdatedAt,
};

function communityProject(siteUrl: string): Project {
  return {
    id: "ai-study-night",
    builderId: builder.uid,
    slug: "ai-study-night",
    title: "AI Study Night",
    description:
      "A campus event where students learned how to use AI tools for research, writing, and project work through live examples, resource cards, and peer practice.",
    privacy: "public",
    stage: "launching",
    builderRole: "Organizer",
    category: "community",
    primarySkills: [
      "Community building",
      "Facilitation",
      "Communication",
      "Operations",
    ],
    currentAsk:
      "Review the resource deck and tell me what would make the next session more useful for first-time AI users.",
    proofStatements: [
      "Organized a practical AI workshop around a current student need.",
      "Brought 37 students into a hands-on session and published follow-up resources.",
      "Turned participant questions into a clearer repeatable event format.",
    ],
    skillEvidence: [
      {
        skill: "Community building",
        evidence: "Hosted a live session with 37 student participants.",
        source: "metric",
      },
      {
        skill: "Facilitation",
        evidence: "Led live examples and peer practice during the workshop.",
        source: "manual",
      },
      {
        skill: "Communication",
        evidence: "Created the flyer, resource deck, and follow-up message.",
        source: "manual",
      },
      {
        skill: "Operations",
        evidence:
          "Managed topic selection, room setup, outreach, and follow-up.",
        source: "manual",
      },
    ],
    coverImageUrl:
      "https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=1400&q=80",
    metricLabel: "students attended",
    metricValue: "37",
    order: 0,
    evidenceBindings: {
      customUrls: [
        `${siteUrl}/examples/ai-study-night-resource-deck.html`,
        `${siteUrl}/examples/ai-study-night-flyer.html`,
      ],
    },
    createdAt: builderCreatedAt,
    lastActiveAt: projectUpdatedAt,
  };
}

function communityWorkEntries(): WorkEntry[] {
  return [
    {
      id: "entry-topic",
      builderId: builder.uid,
      projectId: "ai-study-night",
      source: "manual",
      title: "Scoped the session around practical AI workflows for students",
      annotation:
        "Interviewed classmates and chose research, writing, and project planning because those were the repeated pain points.",
      visibility: "public",
      dateKey: "2026-04-24",
      occurredAt: new Date("2026-04-24T16:00:00.000Z"),
      createdAt: new Date("2026-04-24T16:20:00.000Z"),
    },
    {
      id: "entry-outreach",
      builderId: builder.uid,
      projectId: "ai-study-night",
      source: "manual",
      title: "Created flyer and resource deck for campus outreach",
      annotation:
        "Shared the event through class group chats, two student orgs, and a department newsletter.",
      visibility: "public",
      dateKey: "2026-05-01",
      occurredAt: new Date("2026-05-01T15:30:00.000Z"),
      createdAt: new Date("2026-05-01T15:45:00.000Z"),
    },
    {
      id: "entry-session",
      builderId: builder.uid,
      projectId: "ai-study-night",
      source: "manual",
      title: "Hosted AI Study Night with 37 students",
      annotation:
        "Students practiced turning messy notes into summaries, study plans, and project outlines.",
      visibility: "public",
      dateKey: "2026-05-09",
      occurredAt: new Date("2026-05-09T22:00:00.000Z"),
      createdAt: new Date("2026-05-10T12:00:00.000Z"),
    },
  ];
}

const vouches: Vouch[] = [
  {
    id: "vouch-ai-study-night",
    builderId: builder.uid,
    projectId: "ai-study-night",
    token: "example-vouch",
    authorName: "Riley Park",
    authorRole: "Student org officer",
    relationship: "Event partner",
    text: "Maya made the session feel practical. People left with prompts and workflows they could use the next day.",
    contribution:
      "Planned the event, led the workshop, and handled the follow-up resources.",
    outcome: "37 students attended and the club asked to repeat the format.",
    createdAt: new Date("2026-05-10T13:00:00.000Z"),
    completedAt: new Date("2026-05-10T14:00:00.000Z"),
  },
];

export default function CommunityExampleProjectPage() {
  const siteUrl = getSiteUrl();
  const project = communityProject(siteUrl);
  const projectPageUrl = `${siteUrl}/b/${builder.handle}/${project.slug || project.id}`;

  return (
    <ProjectPage
      builder={builder}
      project={project}
      vouches={vouches}
      workEntries={communityWorkEntries()}
      handle={builder.handle}
      builderHref="/example"
      projectPageUrl={projectPageUrl}
      gitHubActivity={null}
    />
  );
}
