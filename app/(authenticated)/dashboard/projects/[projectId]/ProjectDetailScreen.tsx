"use client";

import {
  IconArrowLeft,
  IconBell,
  IconBolt,
  IconBraces,
  IconBrandReact,
  IconChevronDown,
  IconCircleCheck,
  IconCircleDot,
  IconClock,
  IconDatabase,
  IconDotsVertical,
  IconExternalLink,
  IconEye,
  IconFlag,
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

import { ANIMATIONS } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import type { Project } from "@/types/accelerator";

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

// ── Milestone Row ──────────────────────────────────────────────────

type MilestoneStatus = "verified" | "pending" | "upcoming";

function MilestoneRow({
  status,
  title,
  description,
  date,
}: {
  status: MilestoneStatus;
  title: string;
  description: string;
  date: string;
}) {
  const iconNode = (() => {
    if (status === "verified") {
      return <IconCircleCheck size={18} className="text-[#5CB85C]" />;
    }
    if (status === "pending") {
      return <IconCircleDot size={18} className="text-[#F59E0B]" />;
    }
    return <IconFlag size={18} className="text-[#5C6078]" />;
  })();

  const badge = (() => {
    if (status === "verified") {
      return { label: "Verified", color: "#5CB85C", bg: "#5CB85C14" };
    }
    if (status === "pending") {
      return { label: "Pending", color: "#F59E0B", bg: "#F59E0B14" };
    }
    return { label: "Upcoming", color: "#5C6078", bg: "#FFFFFF08" };
  })();

  return (
    <div className="flex items-start gap-3 py-4">
      <div className="shrink-0 mt-0.5">{iconNode}</div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <p className="text-sm font-medium text-[#EAEDF3]">{title}</p>
          <span
            className="inline-flex h-5 items-center rounded-md px-2 text-[10px] font-medium"
            style={{ color: badge.color, background: badge.bg }}
          >
            {badge.label}
          </span>
        </div>
        <p className="text-xs text-[#8B8FA5]">{description}</p>
      </div>
      <span className="text-xs text-[#5C6078] shrink-0 font-[family-name:var(--font-geist-mono)] tracking-[0.05em]">
        {date}
      </span>
    </div>
  );
}

// ── Activity Row ───────────────────────────────────────────────────

function ActivityRow({
  text,
  time,
  dotColor = "#8B8FA5",
}: {
  text: string;
  time: string;
  dotColor?: string;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <div
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ background: dotColor }}
      />
      <p className="flex-1 text-sm text-[#EAEDF3] min-w-0 truncate">{text}</p>
      <span className="text-xs text-[#5C6078] shrink-0 font-[family-name:var(--font-geist-mono)]">
        {time}
      </span>
    </div>
  );
}

// ── Vouch Row ──────────────────────────────────────────────────────

function VouchRow({
  quote,
  author,
  role,
}: {
  quote: string;
  author: string;
  role: string;
}) {
  return (
    <div className="rounded-2xl border border-[#FFFFFF0E] bg-[#FFFFFF06] px-4 py-4">
      <p className="text-[13px] leading-[1.55] text-[#EAEDF3] italic mb-3">
        &ldquo;{quote}&rdquo;
      </p>
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-[#EAEDF3]">{author}</span>
        <span className="text-xs text-[#5C6078]">·</span>
        <span className="text-xs text-[#8B8FA5]">{role}</span>
      </div>
    </div>
  );
}

// ── Opportunity Row ────────────────────────────────────────────────

function OppRow({
  title,
  meta,
  tags,
}: {
  title: string;
  meta: string;
  tags: string[];
}) {
  return (
    <div className="rounded-2xl bg-[#FFFFFF06] border border-[#FFFFFF0E] p-4">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#EAEDF3] truncate">
            {title}
          </p>
          <p className="text-xs text-[#8B8FA5] mt-0.5">{meta}</p>
        </div>
        <button className="inline-flex h-7 items-center rounded-full bg-[#3B82F6] px-3 text-[11px] font-semibold text-white shadow-[0_0_12px_rgba(59,130,246,0.3)]">
          Apply
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <span
            key={t}
            className="inline-flex h-6 items-center rounded-full border border-[#3B82F630] bg-[#3B82F61A] px-2 text-[10px] font-medium text-[#60A5FA]"
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Main Screen ────────────────────────────────────────────────────

export function ProjectDetailScreen() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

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
      } catch (err) {
        console.error("Failed to load:", err);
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
          <div className="mb-6 h-8 w-40 rounded-xl animate-pulse bg-[#FFFFFF06]" />
          <div className="mb-4 h-14 w-[480px] rounded-xl animate-pulse bg-[#FFFFFF06]" />
          <div className="mb-6 h-6 w-[680px] rounded-lg animate-pulse bg-[#FFFFFF06]" />
          <div className="h-[280px] rounded-2xl animate-pulse bg-[#FFFFFF06]" />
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
              className="flex-1 bg-transparent text-[15px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none font-[family-name:var(--font-geist)]"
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
                  <span className="text-[11px] font-semibold tracking-[0.15em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                    3 OF 5 COMPLETE
                  </span>
                </div>
                <div className="divide-y divide-[#FFFFFF0A]">
                  <MilestoneRow
                    status="verified"
                    title="Research & Validation"
                    description="Interviewed 12 founders, validated core hypothesis"
                    date="Mar 15"
                  />
                  <MilestoneRow
                    status="verified"
                    title="MVP Launch"
                    description="Deployed prediction API with 3 model types"
                    date="Apr 2"
                  />
                  <MilestoneRow
                    status="verified"
                    title="Beta Testing"
                    description="Onboarded 47 beta users, 89% retention"
                    date="Apr 18"
                  />
                  <MilestoneRow
                    status="pending"
                    title="Pitch Deck & Demo Day"
                    description="Prepare pitch and present at Cohort 4 Demo Day"
                    date="May 6"
                  />
                  <MilestoneRow
                    status="upcoming"
                    title="Public Launch"
                    description="Post on Product Hunt, invite cohort builders onto the platform"
                    date="May 22"
                  />
                </div>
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
                <div className="divide-y divide-[#FFFFFF0A]">
                  <ActivityRow
                    text="Logged 3.5 hours on messaging service refactor"
                    time="2h ago"
                  />
                  <ActivityRow
                    text="Received a vouch from Sarah Kim"
                    time="5h ago"
                    dotColor="#3B82F6"
                  />
                  <ActivityRow
                    text="Shipped milestone: Beta Testing complete"
                    time="1d ago"
                    dotColor="#5CB85C"
                  />
                  <ActivityRow
                    text="Matched with AI Builder Residency opportunity"
                    time="2d ago"
                    dotColor="#3B82F6"
                  />
                  <ActivityRow
                    text="Published project page to discovery"
                    time="3d ago"
                  />
                </div>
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
                  <StatRow
                    icon={IconClock}
                    label="Hours logged"
                    value="184"
                    change="+12"
                  />
                  <StatRow
                    icon={IconSparkles}
                    label="Vouches"
                    value="9"
                    change="+2"
                  />
                  <StatRow
                    icon={IconEye}
                    label="Views this week"
                    value="1,284"
                    change="+127"
                    changeColor="#5CB85C"
                  />
                </div>
              </GlassPanel>
            </m.div>

            {/* Vouches */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.12 }}
            >
              <GlassPanel>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[0.2em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                    VOUCHES
                  </span>
                  <span className="text-[11px] font-semibold tracking-[0.15em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                    9 TOTAL
                  </span>
                </div>
                <div className="space-y-3">
                  <VouchRow
                    quote="Laney shipped v1 in under a month. Craft is visible in every detail."
                    author="Alex Rivera"
                    role="Cohort 3 mentor"
                  />
                  <VouchRow
                    quote="The vouch flow is the cleanest I've seen — makes trust feel native."
                    author="Sarah Kim"
                    role="Founder, Plumline"
                  />
                  <VouchRow
                    quote="Real builder energy. Ships every week, responds faster than Slack."
                    author="James Chen"
                    role="Engineer, Linear"
                  />
                </div>
              </GlassPanel>
            </m.div>

            {/* Opportunities matched */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ANIMATIONS.transition.butter, delay: 0.14 }}
            >
              <GlassPanel>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[0.2em] text-[#5C6078] font-[family-name:var(--font-geist-mono)]">
                    OPPORTUNITIES MATCHED
                  </span>
                  <span className="text-[11px] font-semibold tracking-[0.15em] text-[#3B82F6] font-[family-name:var(--font-geist-mono)]">
                    2 NEW
                  </span>
                </div>
                <div className="space-y-3">
                  <OppRow
                    title="Founder Fellowship – Spring"
                    meta="Stripe Atlas · Remote · $25k grant"
                    tags={["React", "TypeScript"]}
                  />
                  <OppRow
                    title="AI Builder Residency"
                    meta="South Park Commons · SF · 12-week"
                    tags={["React", "TypeScript"]}
                  />
                </div>
              </GlassPanel>
            </m.div>
          </div>
        </div>
      </div>
    </div>
  );
}
