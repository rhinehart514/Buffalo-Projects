"use client";

import {
  IconArrowLeft,
  IconBell,
  IconBolt,
  IconBraces,
  IconBrandReact,
  IconChevronDown,
  IconClock,
  IconDatabase,
  IconDotsVertical,
  IconExternalLink,
  IconEye,
  IconPhoto,
  IconPlus,
  IconSearch,
  IconSparkles,
  IconTriangleFilled,
  IconWind,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";

import { ProjectTeamSection } from "@/components/projects";
import { Skeleton } from "@/components/ui-next";
import { ANIMATIONS } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import type { Project, ProjectInvite } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ── Types & constants ──────────────────────────────────────────────

const GRADIENT_BG =
  "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)";

type TechIcon = typeof IconBrandReact;

type TechItem = { label: string; icon: TechIcon };

const DEFAULT_TECH: TechItem[] = [
  { label: "React", icon: IconBrandReact },
  { label: "Next.js", icon: IconTriangleFilled },
  { label: "TypeScript", icon: IconBraces },
  { label: "Supabase", icon: IconDatabase },
  { label: "Tailwind", icon: IconWind },
  { label: "Framer Motion", icon: IconBolt },
];

// ── Glass Panel ────────────────────────────────────────────────────

function GlassPanel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-[#FFFFFF14] bg-[#FFFFFF06] p-6 backdrop-blur-[48px] shadow-[0_4px_32px_rgba(0,0,0,0.25)] ${className}`}
    >
      {children}
    </div>
  );
}

// ── Tech Chip ──────────────────────────────────────────────────────

function TechChip({ icon: Icon, label }: TechItem) {
  return (
    <span className="inline-flex h-9 items-center gap-2 rounded-full border border-[#FFFFFF12] bg-[#FFFFFF06] px-3.5 text-[13px] font-medium text-[#EAEDF3] backdrop-blur-[32px]">
      <Icon size={14} className="text-[#8B8FA5]" />
      {label}
    </span>
  );
}

// ── Stat Row (inside stats panel) ──────────────────────────────────

function StatRow({
  icon: Icon,
  label,
  value,
  change,
  changeColor = "#3B82F6",
}: {
  icon: typeof IconClock;
  label: string;
  value: string;
  change?: string;
  changeColor?: string;
}) {
  return (
    <div className="flex items-center justify-between py-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#3B82F61A]">
          <Icon size={16} className="text-[#3B82F6]" />
        </div>
        <span className="text-[13px] text-[#8B8FA5]">{label}</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-[20px] font-bold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
          {value}
        </span>
        {change && (
          <span
            className="text-[11px] font-semibold font-[family-name:var(--font-geist-mono)]"
            style={{ color: changeColor }}
          >
            {change}
          </span>
        )}
      </div>
    </div>
  );
}

// ── Main Screen ────────────────────────────────────────────────────

export function ProjectDetailScreen() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const { user } = useAuthStore();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [pendingInvites, setPendingInvites] = useState<ProjectInvite[]>([]);

  const isOwner = Boolean(user && project && user.uid === project.builderId);

  const handleInviteCancel = async (inviteId: string) => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        toast.error("Not authenticated");
        return;
      }

      const res = await fetch(
        `/api/builder/projects/${projectId}/invites?inviteId=${inviteId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        toast.error(data.error ?? "Failed to revoke invite");
        return;
      }

      setPendingInvites((prev) => prev.filter((inv) => inv.id !== inviteId));
      toast.success("Invite revoked");
    } catch (err) {
      logger.error("Failed to revoke invite:", err);
      toast.error("Failed to revoke invite");
    }
  };

  useEffect(() => {
    void (async () => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }

        const res = await fetch(`/api/builder/projects/${projectId}`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });

        if (!res.ok) {
          toast.error("Project not found");
          router.push("/dashboard/projects");
          return;
        }

        const data = (await res.json()) as { project: Project };
        setProject(data.project);

        // Fetch pending invites for this project
        const invitesRes = await fetch(
          `/api/builder/projects/${projectId}/invites`,
          { headers: { Authorization: `Bearer ${idToken}` } },
        );
        if (invitesRes.ok) {
          const invitesData = (await invitesRes.json()) as {
            invites: ProjectInvite[];
          };
          setPendingInvites(
            invitesData.invites.filter((inv) => inv.status === "pending"),
          );
        }
      } catch (err) {
        logger.error("Failed to load:", err);
        toast.error("Failed to load project");
      } finally {
        setLoading(false);
      }
    })();
  }, [projectId, router]);

  if (loading) {
    return (
      <div className="relative min-h-screen overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: GRADIENT_BG }}
        />
        <div className="relative z-10 px-12 py-10 pl-24">
          <Skeleton variant="text" className="mb-6 h-8 w-40" />
          <Skeleton variant="text" className="mb-4 h-14 w-[480px]" />
          <Skeleton variant="text" className="mb-6 h-6 w-[680px]" />
          <Skeleton variant="card" className="h-[280px]" />
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div
        className="min-h-screen flex items-center justify-center px-6"
        style={{ background: GRADIENT_BG }}
      >
        <div className="text-center">
          <h1 className="text-xl font-bold text-[#EAEDF3]">
            Project not found
          </h1>
          <Link
            href="/dashboard/projects"
            className="mt-4 inline-block text-sm text-[#3B82F6]"
          >
            Back to Projects
          </Link>
        </div>
      </div>
    );
  }

  const techRaw = (project as unknown as Record<string, unknown>)["techStack"];
  const techStack: TechItem[] =
    Array.isArray(techRaw) && techRaw.length > 0
      ? (techRaw as string[]).map((label) => ({ label, icon: IconBraces }))
      : DEFAULT_TECH;

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: GRADIENT_BG }}
      />
      {/* Glows */}
      <div
        className="pointer-events-none absolute h-[500px] w-[600px] rounded-full opacity-50"
        style={{
          left: 100,
          top: 40,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.09) 0%, transparent 70%)",
        }}
      />
      <div
        className="pointer-events-none absolute h-[500px] w-[700px] rounded-full opacity-40"
        style={{
          left: 500,
          top: 20,
          background:
            "radial-gradient(ellipse at center, rgba(99,102,241,0.06) 0%, transparent 70%)",
        }}
      />
      <div
        className="pointer-events-none absolute h-[500px] w-[600px] rounded-full opacity-35"
        style={{
          left: 700,
          top: 500,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.07) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 px-12 py-10 pl-24">
        {/* Header: search + actions */}
        <m.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ANIMATIONS.transition.butter}
          className="mb-6 flex items-center justify-between gap-4"
        >
          <div className="flex h-11 w-[480px] items-center gap-2.5 rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06] px-4 backdrop-blur-[24px]">
            <IconSearch size={18} className="text-[#5C6078]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search milestones, activity, opportunities..."
              className="flex-1 bg-transparent text-base text-[#EAEDF3] placeholder:text-[#5C6078] outline-none font-[family-name:var(--font-geist)]"
            />
            <span className="inline-flex h-6 items-center justify-center rounded-md border border-[#FFFFFF14] bg-[#FFFFFF0A] px-2 text-[11px] font-medium text-[#5C6078] font-[family-name:var(--font-geist)]">
              ⌘K
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#3B82F6] px-5 text-sm font-medium text-white shadow-[0_0_24px_rgba(59,130,246,0.4)] transition-colors hover:bg-[#60A5FA]">
              <IconPlus size={16} />
              Log work
            </button>
            <button
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFFFFF14] bg-[#FFFFFF06]"
              aria-label="Notifications"
            >
              <IconBell size={18} className="text-[#8B8FA5]" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#3B82F6]" />
            </button>
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-[#FFFFFF14]" />
              <IconChevronDown size={14} className="text-[#8B8FA5]" />
            </div>
          </div>
        </m.div>

        {/* Back link */}
        <m.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.02 }}
          className="mb-5"
        >
          <Link
            href="/dashboard/projects"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
          >
            <IconArrowLeft size={18} />
            Back to Projects
          </Link>
        </m.div>

        {/* Hero row */}
        <m.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.04 }}
          className="mb-3 flex items-start justify-between gap-6"
        >
          <div className="flex flex-col gap-3 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-[48px] font-bold leading-[1.05] tracking-[-0.03em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                {project.title}
              </h1>
              <span className="inline-flex h-9 items-center gap-2 rounded-full bg-[#5CB85C1A] px-3.5 text-[12px] font-semibold text-[#5CB85C]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#5CB85C]" />
                Active
              </span>
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#FFFFFF12] bg-[#FFFFFF06] px-3 text-[12px] font-medium text-[#8B8FA5] backdrop-blur-[32px]">
                <IconSparkles size={12} className="text-[#3B82F6]" />
                Solo
              </span>
            </div>
            {project.description && (
              <p className="text-base leading-[1.5] text-[#8B8FA5] max-w-[720px]">
                {project.description}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button className="inline-flex h-10 items-center gap-2 rounded-full bg-[#3B82F6] px-5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(59,130,246,0.4)] transition-colors hover:bg-[#60A5FA]">
              Log work
            </button>
            <button className="inline-flex h-10 items-center rounded-full border border-[#FFFFFF14] bg-[#FFFFFF06] px-5 text-sm font-semibold text-[#EAEDF3] transition-colors hover:bg-[#FFFFFF0A]">
              Share
            </button>
            <button
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#FFFFFF14] bg-[#FFFFFF06] transition-colors hover:bg-[#FFFFFF0A]"
              aria-label="More"
            >
              <IconDotsVertical size={16} className="text-[#8B8FA5]" />
            </button>
          </div>
        </m.div>

        {/* Tech stack */}
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ ...ANIMATIONS.transition.butter, delay: 0.08 }}
          className="mb-7 flex flex-wrap gap-2"
        >
          {techStack.map((t) => (
            <TechChip key={t.label} icon={t.icon} label={t.label} />
          ))}
        </m.div>

        {/* Divider */}
        <div
          className="mb-7 h-px"
          style={{
            background:
              "linear-gradient(90deg, transparent, #FFFFFF0A 30%, #FFFFFF0A 70%, transparent)",
          }}
        />

        {/* Body - two columns */}
        <div className="flex gap-7">
          {/* LEFT COLUMN */}
          <div className="flex-1 min-w-0 space-y-6">
            {/* Preview */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.1 }}
            >
              {project.coverImageUrl ? (
                <div
                  className="relative h-[280px] rounded-2xl border border-[#FFFFFF14] bg-cover bg-center overflow-hidden"
                  style={{ backgroundImage: `url(${project.coverImageUrl})` }}
                >
                  <div className="absolute bottom-5 left-5 inline-flex items-center gap-1.5 rounded-full bg-[#0A0D14CC] px-3.5 py-1.5 text-xs text-[#EAEDF3] backdrop-blur-[12px]">
                    <IconExternalLink size={14} />
                    {project.projectUrl?.replace(/^https?:\/\//, "") ||
                      "predictionengine.app"}
                  </div>
                </div>
              ) : (
                <div className="relative h-[280px] rounded-2xl border border-dashed border-[#FFFFFF14] bg-[#FFFFFF06] flex items-center justify-center overflow-hidden">
                  <div
                    className="absolute inset-0 opacity-60"
                    style={{
                      background:
                        "radial-gradient(ellipse at 30% 30%, rgba(59,130,246,0.25) 0%, transparent 60%)",
                    }}
                  />
                  <IconPhoto size={32} className="text-[#5C6078] relative" />
                </div>
              )}
            </m.div>

            {/* Milestones */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.12 }}
            >
              <GlassPanel>
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[0.2em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                    MILESTONES
                  </span>
                </div>
                <p className="py-8 text-center text-[13px] text-[#5C6078]">
                  No milestones yet
                </p>
              </GlassPanel>
            </m.div>

            {/* Recent Activity */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.14 }}
            >
              <GlassPanel>
                <div className="mb-3">
                  <span className="text-[11px] font-semibold tracking-[0.2em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                    RECENT ACTIVITY
                  </span>
                </div>
                <p className="py-8 text-center text-[13px] text-[#5C6078]">
                  No activity yet
                </p>
              </GlassPanel>
            </m.div>
          </div>

          {/* RIGHT COLUMN */}
          <div className="w-[360px] shrink-0 space-y-6">
            {/* Stats panel */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.1 }}
            >
              <GlassPanel>
                <div className="mb-2">
                  <span className="text-[11px] font-semibold tracking-[0.2em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                    STATS
                  </span>
                </div>
                <div className="divide-y divide-[#FFFFFF0A]">
                  <StatRow icon={IconClock} label="Hours logged" value="0" />
                  <StatRow icon={IconSparkles} label="Vouches" value="0" />
                  <StatRow icon={IconEye} label="Views this week" value="0" />
                </div>
              </GlassPanel>
            </m.div>

            {/* Team */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.11 }}
            >
              <ProjectTeamSection
                projectId={project.id}
                projectTitle={project.title}
                owner={{
                  id: project.builderId,
                  name: user?.displayName ?? "Project Owner",
                  avatarUrl: user?.photoURL ?? undefined,
                }}
                collaborators={project.collaborators ?? []}
                pendingInvites={pendingInvites}
                openRoles={project.openRoles ?? []}
                onInviteCancel={(id) => void handleInviteCancel(id)}
                isOwner={isOwner}
              />
            </m.div>

            {/* Vouches */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.13 }}
            >
              <GlassPanel>
                <div className="mb-3">
                  <span className="text-[11px] font-semibold tracking-[0.2em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                    VOUCHES
                  </span>
                </div>
                <p className="py-6 text-center text-[13px] text-[#5C6078]">
                  No vouches yet
                </p>
              </GlassPanel>
            </m.div>

            {/* Opportunities matched */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.14 }}
            >
              <GlassPanel>
                <div className="mb-3">
                  <span className="text-[11px] font-semibold tracking-[0.2em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                    OPPORTUNITIES
                  </span>
                </div>
                <p className="py-6 text-center text-[13px] text-[#5C6078]">
                  No matches yet
                </p>
              </GlassPanel>
            </m.div>
          </div>
        </div>
      </div>
    </div>
  );
}
