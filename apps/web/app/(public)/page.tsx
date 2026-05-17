import type { Metadata } from "next";

import { HomeScreen } from "./home/HomeScreen";
import type { BuilderShowcaseData } from "./home/HomeScreen";

import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import { buildProofVisibilitySummary } from "@/services/proofVisibilityService";
import type { ProofVisibilitySummary } from "@/types/accelerator";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "Buffalo Projects is an open-source project accelerator that helps students turn scattered projects, evidence, milestones, and outcomes into project pages they can inspect, share, and improve.";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: DESCRIPTION,
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo.png`,
      },
      description: DESCRIPTION,
    },
  ],
};

export const metadata: Metadata = {
  title:
    "Buffalo Projects - Turn your real student projects into dense, sendable pages that make people actually believe you built something",
  description: DESCRIPTION,
  openGraph: {
    title:
      "Buffalo Projects - Turn your real student projects into dense, sendable pages that make people actually believe you built something",
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects - Turn your real student projects into dense, sendable pages that make people actually believe you built something",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title:
      "Buffalo Projects - Turn your real student projects into dense, sendable pages that make people actually believe you built something",
    description: DESCRIPTION,
    images: [`${SITE_URL}/og.png`],
  },
  alternates: {
    canonical: SITE_URL,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const FALLBACK_SHOWCASE: BuilderShowcaseData = {
  name: "Maya Chen",
  handle: "maya-chen",
  featuredHref: "/example/community",
  oneLiner:
    "Student organizer turning practical AI learning into visible campus momentum.",
  languages: {
    Facilitation: 38,
    Operations: 28,
    Communication: 22,
    "AI workflow": 12,
  },
  projects: [
    {
      name: "AI Study Night",
      meta: "A campus workshop packaged with attendance, resources, participant feedback, and a clear next ask.",
    },
    {
      name: "Resource follow-up",
      meta: "Turned student questions into a reusable deck and repeatable event format.",
    },
  ],
  vouches: [
    {
      text: "Made the session practical enough that people could use the workflows the next day.",
      author: "Riley P., Student org officer",
    },
  ],
};

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  fallback: T,
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<T>((resolve) => {
    timeoutId = setTimeout(() => resolve(fallback), ms);
  });

  return Promise.race([promise, timeout]).finally(() => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  });
}

async function getShowcaseBuilder(): Promise<BuilderShowcaseData> {
  try {
    const { getBuilderByHandle, getBuilderProjects, getVouchesForBuilder } =
      await import("@/services/acceleratorService");

    const builder = await withTimeout(
      getBuilderByHandle("maya-chen", {
        includePrivate: false,
      }),
      1500,
      null,
    );

    if (!builder) {
      return FALLBACK_SHOWCASE;
    }

    const [projects, vouches] = await withTimeout(
      Promise.all([
        getBuilderProjects(builder.uid),
        getVouchesForBuilder(builder.uid),
      ]),
      1500,
      [[], []],
    );
    const publicProjects = projects.filter(
      (project) => project.privacy === "public",
    );
    const publicProjectIds = new Set(
      publicProjects.map((project) => project.id),
    );
    const publicGithubStats = filterGithubStatsToVisibleProjects(
      builder.githubStats,
      publicProjects,
    );
    const publicVouches = vouches.filter(
      (vouch) =>
        vouch.text &&
        (!vouch.projectId || publicProjectIds.has(vouch.projectId)),
    );

    return {
      name: builder.name,
      handle: builder.handle,
      oneLiner: builder.oneLiner,
      avatarUrl: builder.avatarUrl,
      languages: publicGithubStats?.languages,
      projects: publicProjects.slice(0, 2).map((p) => ({
        name: p.title || p.id,
        meta: p.description || "",
      })),
      vouches: publicVouches.slice(0, 2).map((v) => ({
        text: v.text!,
        author: `${v.authorName}${v.authorRole ? `, ${v.authorRole}` : ""}`,
      })),
    };
  } catch {
    return FALLBACK_SHOWCASE;
  }
}

async function getProofVisibility(): Promise<ProofVisibilitySummary[]> {
  try {
    const { listPublicBuilders, getBuilderProjects, getVouchesForBuilder } =
      await import("@/services/acceleratorService");
    const { getWorkEntries } = await import("@/services/workEntryService");

    const builders = await withTimeout(listPublicBuilders(), 1500, []);
    const summaries = await withTimeout(
      Promise.all(
        builders.slice(0, 8).map(async (builder) => {
          const [projects, workEntries, vouches] = await Promise.all([
            getBuilderProjects(builder.uid).catch(() => []),
            getWorkEntries(builder.uid, {
              publicOnly: true,
              limit: 20,
            }).catch(() => []),
            getVouchesForBuilder(builder.uid).catch(() => []),
          ]);
          return buildProofVisibilitySummary({
            builder,
            projects,
            workEntries,
            vouches,
          });
        }),
      ),
      1500,
      [],
    );

    return summaries
      .filter(
        (summary) =>
          summary.projectCount + summary.updateCount + summary.vouchCount > 0,
      )
      .slice(0, 6);
  } catch {
    return [];
  }
}

export default async function LandingPage() {
  const [showcase, proofVisibility] = await Promise.all([
    getShowcaseBuilder(),
    getProofVisibility(),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeScreen showcase={showcase} proofVisibility={proofVisibility} />
    </>
  );
}
