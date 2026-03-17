import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { adminDb } from "@/services/firebaseAdmin";
import type { Workspace } from "@/types";
import type { Builder, WeeklyMilestone } from "@/types/accelerator";

interface Props {
  params: Promise<{ slug: string }>;
}

async function getWorkspaceBySlug(slug: string) {
  const snap = await adminDb
    .collection("workspaces")
    .where("slug", "==", slug)
    .where("isPublic", "==", true)
    .limit(1)
    .get();

  if (snap.empty) {
    return null;
  }
  const doc = snap.docs[0]!;
  return { code: doc.id, ...doc.data() } as Workspace & { code: string };
}

async function getBuilderForWorkspace(workspaceCode: string) {
  const snap = await adminDb
    .collection("builders")
    .where("workspaceCode", "==", workspaceCode)
    .limit(1)
    .get();

  if (snap.empty) {
    return null;
  }
  const doc = snap.docs[0]!;
  return { uid: doc.id, ...doc.data() } as Builder;
}

async function getMilestones(builderId: string) {
  const snap = await adminDb
    .collection("submissions")
    .where("builderId", "==", builderId)
    .orderBy("week", "asc")
    .get();
  return snap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as WeeklyMilestone,
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const workspace = await getWorkspaceBySlug(slug);

  if (!workspace) {
    return { title: "Project Not Found — Buffalo Projects" };
  }

  return {
    title: `${workspace.projectName} — Buffalo Projects`,
    description: workspace.oneLiner || workspace.description || undefined,
    openGraph: {
      title: workspace.projectName || "Buffalo Projects",
      description: workspace.oneLiner || workspace.description || undefined,
    },
  };
}

export default async function ShowcasePage({ params }: Props) {
  const { slug } = await params;
  const workspace = await getWorkspaceBySlug(slug);

  if (!workspace) {
    notFound();
  }

  const builder = await getBuilderForWorkspace(workspace.code);
  const milestones = builder ? await getMilestones(builder.uid) : [];

  const trackLabel = builder?.track === "operator" ? "Operator" : "Builder";

  return (
    <div className="min-h-screen bg-[#09090b] text-white selection:bg-blue-400/20">
      {/* Nav */}
      <nav className="border-b border-white/[0.06] px-6 md:px-12 py-5 flex items-center justify-between">
        <Link
          href="/"
          className="text-sm font-mono text-white/30 tracking-wider hover:text-white/50 transition-colors"
        >
          Buffalo Projects
        </Link>
        <Link
          href="/demo-day"
          className="text-sm text-white/30 hover:text-blue-400 transition-colors"
        >
          Demo Day →
        </Link>
      </nav>

      <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-3xl space-y-12">
        {/* Header */}
        <div>
          {builder && (
            <div className="flex items-center gap-3 mb-4">
              <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-medium text-blue-400 uppercase tracking-wider">
                {trackLabel} Track
              </span>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[10px] font-medium text-white/30 uppercase tracking-wider">
                {builder.cohort}
              </span>
            </div>
          )}

          <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-white">
            {workspace.projectName || "Untitled Project"}
          </h1>

          {builder && (
            <p className="mt-3 text-sm text-white/40">
              by {builder.name}
            </p>
          )}

          {workspace.oneLiner && (
            <p className="mt-4 text-lg text-white/60 leading-relaxed">
              {workspace.oneLiner}
            </p>
          )}
        </div>

        {/* Description */}
        {workspace.description && (
          <div>
            <p className="text-sm text-white/50 leading-relaxed">
              {workspace.description}
            </p>
          </div>
        )}

        {/* Tags */}
        {workspace.tags && workspace.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {workspace.tags.map((tag: string) => (
              <span
                key={tag}
                className="rounded-full bg-white/[0.04] border border-white/[0.08] px-3 py-1 text-xs text-white/40"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Journey timeline */}
        {milestones.length > 0 && (
          <div className="space-y-4">
            <p className="text-xs font-mono text-white/25 uppercase tracking-wider">
              The Journey
            </p>
            <div className="space-y-3">
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 space-y-2"
                >
                  <p className="text-[10px] font-mono text-blue-400/50 uppercase tracking-wider">
                    Week {m.week}
                  </p>
                  <div>
                    <p className="text-[10px] font-medium text-white/30 uppercase">
                      Shipped
                    </p>
                    <p className="text-sm text-white/60">{m.shipped}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-white/30 uppercase">
                      Learned
                    </p>
                    <p className="text-sm text-white/60">{m.learned}</p>
                  </div>
                  {m.evidenceLinks && m.evidenceLinks.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {m.evidenceLinks.map((url) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-400/60 hover:text-blue-400 transition-colors"
                        >
                          {new URL(url).hostname} ↗
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Links */}
        {workspace.publicLink && (
          <div>
            <a
              href={workspace.publicLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-5 py-2.5 text-sm font-medium text-blue-400 hover:bg-blue-500/20 transition-colors"
            >
              Visit project ↗
            </a>
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-white/[0.06] pt-10 text-center">
          <p className="text-xs text-white/20">
            Built with{" "}
            <Link
              href="/"
              className="text-white/30 hover:text-blue-400 transition-colors"
            >
              Buffalo Projects
            </Link>
          </p>
          <Link
            href="/apply"
            className="mt-3 inline-block text-sm text-blue-400/60 hover:text-blue-400 transition-colors"
          >
            Join the next cohort →
          </Link>
        </div>
      </div>
    </div>
  );
}
