import type { Metadata } from "next";
import Link from "next/link";

import { adminDb } from "@/services/firebaseAdmin";
import type { Workspace } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Demo Day — Spring 2026 — Buffalo Projects",
  description:
    "See what Buffalo Projects builders shipped during the Spring 2026 cohort.",
};

async function getPublishedProjects() {
  const snap = await adminDb
    .collection("workspaces")
    .where("isPublic", "==", true)
    .orderBy("lastModified", "desc")
    .limit(50)
    .get();

  return snap.docs.map(
    (d) => ({ code: d.id, ...d.data() }) as Workspace & { code: string },
  );
}

export default async function DemoDayPage() {
  const projects = await getPublishedProjects();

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
      </nav>

      <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-5xl">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70 mb-4">
          Demo Day
        </p>
        <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-white">
          Spring 2026
        </h1>
        <p className="mt-4 text-base text-white/40 leading-relaxed max-w-xl">
          These are the projects built during the Buffalo Projects Spring 2026
          cohort. Each one started as an idea and was shaped through 5 weeks of
          building, learning, and shipping.
        </p>

        {/* Project grid */}
        {projects.length === 0 ? (
          <div className="mt-16 text-center">
            <p className="text-sm text-white/30">
              Projects will appear here as builders publish their work.
            </p>
          </div>
        ) : (
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project) => (
              <Link
                key={project.code}
                href={project.slug ? `/p/${project.slug}` : "#"}
                className="group block rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 hover:border-blue-500/30 hover:bg-blue-500/[0.04] transition-all"
              >
                <h3 className="text-base font-semibold text-white group-hover:text-blue-400 transition-colors">
                  {project.projectName || "Untitled Project"}
                </h3>
                {project.oneLiner && (
                  <p className="mt-2 text-sm text-white/40 line-clamp-2">
                    {project.oneLiner}
                  </p>
                )}
                {project.tags && project.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {project.tags.slice(0, 3).map((tag: string) => (
                      <span
                        key={tag}
                        className="rounded-full bg-white/[0.04] border border-white/[0.06] px-2 py-0.5 text-[10px] text-white/30"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}

        {/* CTA */}
        <div className="mt-20 border-t border-white/[0.06] pt-10 text-center">
          <p className="text-sm text-white/30">
            Want to build something?
          </p>
          <Link
            href="/apply"
            className="mt-3 inline-block rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all"
          >
            Join the next cohort
          </Link>
        </div>
      </div>
    </div>
  );
}
