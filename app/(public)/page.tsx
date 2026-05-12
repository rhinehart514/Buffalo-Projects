import type { Metadata } from "next";

import { HomeScreen } from "./home/HomeScreen";
import type { BuilderShowcaseData } from "./home/HomeScreen";

import { buildProofVisibilitySummary } from "@/services/proofVisibilityService";
import type { ProofVisibilitySummary } from "@/types/accelerator";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "Buffalo Projects is an open-source proof accelerator that helps students turn scattered projects, evidence, milestones, and outcomes into proof pages they can inspect, share, and improve.";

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
  title: "Buffalo Projects - Turn real work into proof you can send",
  description: DESCRIPTION,
  openGraph: {
    title: "Buffalo Projects - Turn real work into proof you can send",
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects - Turn real work into proof you can send",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects - Turn real work into proof you can send",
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
  name: "Jacob Rhinehart",
  handle: "jacob-rhinehart",
  oneLiner: "Turning real student work into proof people can inspect and send.",
  languages: { TypeScript: 52, Python: 24, JavaScript: 14, CSS: 10 },
  projects: [
    {
      name: "buffalo-platform",
      meta: "A compressed proof workflow with evidence, milestones, readiness, and share links.",
    },
    {
      name: "signal-board",
      meta: "Turns shipped work into clear proof a reviewer can inspect and act on.",
    },
  ],
  vouches: [
    {
      text: "Showed up consistently and made the work easy to follow.",
      author: "Laney F., Product",
    },
    {
      text: "Turned a rough idea into something people could actually back.",
      author: "Mike R., Engineering",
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
      getBuilderByHandle("jacob-rhinehart", {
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

    return {
      name: builder.name,
      handle: "jacob-rhinehart",
      oneLiner: builder.oneLiner,
      avatarUrl: builder.avatarUrl,
      languages: builder.githubStats?.languages,
      projects: projects
        .filter((p) => p.privacy === "public")
        .slice(0, 2)
        .map((p) => ({
          name: p.title || p.id,
          meta: p.description || "",
        })),
      vouches: vouches
        .filter((v) => v.text)
        .slice(0, 2)
        .map((v) => ({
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
