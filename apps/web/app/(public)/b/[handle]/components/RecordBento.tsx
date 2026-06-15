/**
 * RecordBento — the public record as a wall of inspectable tiles.
 *
 * This is the bento layout of `/b/[handle]`: a slim identity row (name, track,
 * skills, counts), then a grid of tiles rendered FROM the builder's real record
 * (featured work, about, a vouch, the agent-readable twin, outbound links, and
 * the rest of the projects). It is a rendered VIEW of the record, not a hand-placed
 * canvas — the system fills each tile from a real field, and a tile with
 * nothing real to say is simply not rendered (the no-filler rule). A sparse
 * record gets a smaller, honest wall; it never fills with decorative squares.
 *
 * Server component: no client state. The owner's arrange/hide/publish controls
 * stay on the floating OwnerToolbar, which the page renders alongside this.
 */

import {
  ArrowUpRight,
  FileJson2,
  Github,
  Globe,
  Linkedin,
  Twitter,
  type LucideIcon,
} from "lucide-react";
import { Link } from "next-view-transitions";

import { formatDisplayName } from "./builderPageHelpers";
import type {
  PublicBuilder,
  PublicProjectClient,
  PublicVouch,
} from "./publicTypes";

import { Badge, Bento, BentoTile, Button } from "@/components/ui-next";

interface RecordBentoProps {
  builder: PublicBuilder;
  handle: string;
  token?: string;
  featuredProject: PublicProjectClient | null;
  /** Foreground + quiet projects beyond the featured one. */
  otherProjects: PublicProjectClient[];
  vouches: PublicVouch[];
  projectCount: number;
  vouchCount: number;
  workEntryCount: number;
}

export function RecordBento({
  builder,
  handle,
  token,
  featuredProject,
  otherProjects,
  vouches,
  projectCount,
  vouchCount,
  workEntryCount,
}: RecordBentoProps) {
  const aboutLine = strongLine(builder.bio, 24);
  const links = outboundLinks(builder);
  const featuredVouch = vouches[0] ?? null;

  return (
    <section className="flex flex-col gap-6">
      <RecordIdentityRow
        builder={builder}
        projectCount={projectCount}
        vouchCount={vouchCount}
        workEntryCount={workEntryCount}
      />

      <Bento>
        {/* Featured work — the hero banner. The cover image fills it when the
            builder has one; otherwise the strongest claim carries the tile. */}
        {featuredProject ? (
          <FeaturedTile
            project={featuredProject}
            handle={handle}
            token={token}
          />
        ) : null}

        {/* About — the longer self-description (the one-liner already sits in
            the identity row; this is the distinct, fuller line). */}
        {aboutLine ? (
          <BentoTile span={2}>
            <p className="eyebrow">About</p>
            <p className="mt-3 text-[16px] leading-7 text-foreground [text-wrap:pretty]">
              {aboutLine}
            </p>
          </BentoTile>
        ) : null}

        {/* A named witness to the work — provenance, not endorsement. */}
        {featuredVouch ? (
          <BentoTile span={2}>
            <p className="eyebrow">Vouch</p>
            {featuredVouch.text ? (
              <p className="mt-3 flex-1 text-[15px] leading-7 text-foreground [text-wrap:pretty]">
                &ldquo;{featuredVouch.text}&rdquo;
              </p>
            ) : (
              <div className="flex-1" />
            )}
            <p className="mt-4 text-[12px] font-medium text-foreground">
              {featuredVouch.authorName}
              {featuredVouch.authorRole ? (
                <span className="font-normal text-foreground-secondary">
                  {" "}
                  / {featuredVouch.authorRole}
                </span>
              ) : null}
            </p>
          </BentoTile>
        ) : null}

        {/* The agent-readable twin — the record's machine layer, and the
            page's bold signature tile: a deep ink surface against the paper
            canvas. The thing no portfolio has, made the loudest object here. */}
        <BentoTile span={2} tone="dark" asChild interactive>
          <a
            href={`/b/${handle}/json${token ? `?token=${encodeURIComponent(token)}` : ""}`}
          >
            <FileJson2
              size={22}
              strokeWidth={1.6}
              className="text-background/80"
              aria-hidden
            />
            <p className="mt-4 text-[17px] font-semibold text-background">
              Agent-readable
            </p>
            <p className="mt-1.5 flex-1 text-[13px] leading-6 text-background/65 [text-wrap:pretty]">
              Read this record as structured JSON, or connect it over MCP — your
              AI co-pilot reads and writes the work directly.
            </p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-background/80 transition-colors group-hover:text-background">
              View JSON
              <ArrowUpRight size={14} strokeWidth={2} aria-hidden />
            </span>
          </a>
        </BentoTile>

        {/* Outbound links — bento.me style: each tile wears its destination's
            identity (the platform glyph small up top, a large faded glyph as a
            watermark), not plain text. */}
        {links.map((link) => (
          <BentoTile key={link.label} asChild interactive className="relative">
            <a href={link.href} target="_blank" rel="noopener noreferrer">
              <link.Icon
                size={64}
                strokeWidth={1}
                aria-hidden
                className="pointer-events-none absolute -bottom-3 -right-2 text-foreground/[0.06] transition-transform duration-200 ease-out group-hover:scale-110"
              />
              <link.Icon
                size={20}
                strokeWidth={1.8}
                aria-hidden
                className="text-foreground-secondary"
              />
              <p className="mt-auto text-[14px] font-medium text-foreground">
                {link.label}
              </p>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[12px] text-foreground-tertiary">
                {link.display}
                <ArrowUpRight
                  size={13}
                  strokeWidth={1.8}
                  aria-hidden
                  className="transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </span>
            </a>
          </BentoTile>
        ))}

        {/* The rest of the work — one tile per project. */}
        {otherProjects.map((project) => (
          <ProjectTile
            key={project.id}
            project={project}
            handle={handle}
            token={token}
          />
        ))}
      </Bento>
    </section>
  );
}

// ── Identity row ────────────────────────────────────────────────────

function RecordIdentityRow({
  builder,
  projectCount,
  vouchCount,
  workEntryCount,
}: {
  builder: PublicBuilder;
  projectCount: number;
  vouchCount: number;
  workEntryCount: number;
}) {
  const oneLiner = strongLine(builder.oneLiner, 18);
  const trackLabel = builder.evidenceTrack
    ? cap(builder.evidenceTrack)
    : builder.track === "operator"
      ? "Operator"
      : "Builder";
  const lastActive = relativeTime(toDate(builder.lastActiveAt));
  // Skills live with the identity now (a couple of tags never filled a whole
  // tile). A few inline, the rest collapsed to a count.
  const tags = [...new Set(builder.tags ?? [])];
  const visibleTags = tags.slice(0, 5);
  const overflowTags = tags.length - visibleTags.length;
  const counts = [
    projectCount > 0
      ? `${projectCount} project${projectCount === 1 ? "" : "s"}`
      : null,
    workEntryCount > 0
      ? `${workEntryCount} update${workEntryCount === 1 ? "" : "s"}`
      : null,
    vouchCount > 0
      ? `${vouchCount} vouch${vouchCount === 1 ? "" : "es"}`
      : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-wrap items-start gap-4">
      <Avatar src={builder.avatarUrl} name={builder.name} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-[24px] font-semibold leading-tight tracking-normal text-foreground sm:text-[28px]">
            {formatDisplayName(builder.name)}
          </h1>
          <Badge variant="secondary" appearance="light" size="sm">
            {trackLabel}
          </Badge>
        </div>
        {oneLiner ? (
          <p className="mt-1.5 max-w-[640px] text-[15px] leading-6 text-foreground-secondary [text-wrap:pretty]">
            {oneLiner}
          </p>
        ) : null}
        {visibleTags.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {visibleTags.map((tag) => (
              <Badge key={tag} variant="secondary" appearance="light" size="sm">
                {tag}
              </Badge>
            ))}
            {overflowTags > 0 ? (
              <span className="text-[12px] text-foreground-tertiary">
                +{overflowTags}
              </span>
            ) : null}
          </div>
        ) : null}
        <p className="mt-2.5 flex flex-wrap items-center gap-x-2 text-[12px] text-foreground-tertiary">
          {counts.length > 0 ? <span>{counts.join(" · ")}</span> : null}
          {counts.length > 0 ? <span aria-hidden>·</span> : null}
          <span>{lastActive}</span>
        </p>
      </div>
    </div>
  );
}

// ── Project tiles ───────────────────────────────────────────────────

function FeaturedTile({
  project,
  handle,
  token,
}: {
  project: PublicProjectClient;
  handle: string;
  token?: string;
}) {
  const href = projectHref(project, handle, token);
  const claim =
    (project.proofStatements && project.proofStatements[0]) ||
    project.description ||
    null;
  const evidence = [
    project.projectUrl ? "Live work" : null,
    project.githubRepoUrl ? "Repository" : null,
    ...(project.primarySkills ?? []).slice(0, 2),
  ].filter(Boolean);

  // Cover image present → a media banner with the artifact filling the tile
  // and a legibility scrim under the title (functional overlay, not decoration).
  if (project.coverImageUrl) {
    return (
      <BentoTile span={4} tall tone="media" padding="none" asChild interactive>
        <Link
          href={href}
          prefetch={false}
          style={{ viewTransitionName: `vt-project-${project.id}` }}
          className="relative"
        >
          <img
            src={project.coverImageUrl}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-2/3 bg-[linear-gradient(180deg,transparent_0%,rgb(0_0_0/0.82)_100%)]"
          />
          <div className="relative mt-auto p-6">
            <p className="eyebrow text-white/70">Featured work</p>
            <h2 className="mt-2 text-[22px] font-semibold leading-tight text-white sm:text-[26px]">
              {project.title}
            </h2>
            {claim ? (
              <p className="mt-1.5 max-w-[640px] text-[14px] leading-6 text-white/80 [text-wrap:pretty]">
                {claim}
              </p>
            ) : null}
          </div>
        </Link>
      </BentoTile>
    );
  }

  // No cover → the strongest claim carries a raised text banner with a large
  // faded initial watermark for presence (sized to content, not forced tall —
  // an empty middle reads as a broken hero).
  return (
    <BentoTile span={4} tone="raised" padding="lg" className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-8 right-2 select-none text-[10rem] font-bold leading-none text-foreground/[0.04]"
      >
        {project.title.charAt(0).toUpperCase()}
      </span>
      <p className="eyebrow">Featured work</p>
      <h2 className="mt-2 text-[22px] font-semibold leading-tight text-foreground sm:text-[26px]">
        {project.title}
      </h2>
      {claim ? (
        <p className="mt-2 max-w-[680px] text-[15px] leading-7 text-foreground-secondary [text-wrap:pretty]">
          {claim}
        </p>
      ) : null}
      {evidence.length > 0 ? (
        <p className="mt-3 text-[13px] text-foreground-tertiary">
          {evidence.join(" · ")}
        </p>
      ) : null}
      <div className="mt-auto pt-5">
        <Button asChild size="sm" variant="secondary">
          <Link
            href={href}
            prefetch={false}
            style={{ viewTransitionName: `vt-project-${project.id}` }}
          >
            Open work
            <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden />
          </Link>
        </Button>
      </div>
    </BentoTile>
  );
}

function ProjectTile({
  project,
  handle,
  token,
}: {
  project: PublicProjectClient;
  handle: string;
  token?: string;
}) {
  const href = projectHref(project, handle, token);
  const claim =
    (project.proofStatements && project.proofStatements[0]) ||
    project.description ||
    null;

  if (project.coverImageUrl) {
    return (
      <BentoTile tone="media" padding="none" asChild interactive>
        <Link
          href={href}
          prefetch={false}
          style={{ viewTransitionName: `vt-project-${project.id}` }}
          className="relative"
        >
          <img
            src={project.coverImageUrl}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(180deg,transparent_0%,rgb(0_0_0/0.8)_100%)]"
          />
          <div className="relative mt-auto p-4">
            <h3 className="text-[15px] font-semibold leading-tight text-white">
              {project.title}
            </h3>
          </div>
        </Link>
      </BentoTile>
    );
  }

  return (
    <BentoTile asChild interactive className="relative">
      <Link
        href={href}
        prefetch={false}
        style={{ viewTransitionName: `vt-project-${project.id}` }}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-6 right-1 select-none text-[6rem] font-bold leading-none text-foreground/[0.04] transition-transform duration-200 ease-out group-hover:scale-105"
        >
          {project.title.charAt(0).toUpperCase()}
        </span>
        <h3 className="text-[15px] font-semibold leading-tight text-foreground">
          {project.title}
        </h3>
        {claim ? (
          <p className="mt-2 line-clamp-3 flex-1 text-[13px] leading-6 text-foreground-secondary">
            {claim}
          </p>
        ) : (
          <div className="flex-1" />
        )}
        <span className="mt-3 inline-flex items-center gap-1 text-[12px] text-foreground-secondary group-hover:text-foreground">
          Open work
          <ArrowUpRight size={13} strokeWidth={1.8} aria-hidden />
        </span>
      </Link>
    </BentoTile>
  );
}

// ── Local helpers ───────────────────────────────────────────────────

function Avatar({ src, name }: { src?: string; name: string }) {
  const ring =
    "shadow-[0_2px_4px_rgba(0,0,0,0.05),0_10px_24px_-12px_rgba(0,0,0,0.20)] ring-1 ring-black/[0.06] dark:ring-white/[0.08]";
  if (!src) {
    return (
      <div
        className={`flex size-16 shrink-0 items-center justify-center rounded-full bg-card text-2xl font-semibold text-foreground ${ring}`}
      >
        {name.charAt(0).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      width={64}
      height={64}
      className={`size-16 shrink-0 rounded-full object-cover ${ring}`}
    />
  );
}

function projectHref(
  project: PublicProjectClient,
  handle: string,
  token?: string,
): string {
  const forwardedToken =
    token && project.privacy !== "public" ? token : undefined;
  return `/b/${handle}/${project.slug || project.id}${
    forwardedToken ? `?token=${encodeURIComponent(forwardedToken)}` : ""
  }`;
}

interface LinkTileData {
  label: string;
  href: string;
  display: string;
  Icon: LucideIcon;
}

function outboundLinks(builder: PublicBuilder): LinkTileData[] {
  const s = builder.socialLinks;
  if (!s) {
    return [];
  }
  const out: LinkTileData[] = [];
  if (s.github) {
    out.push({
      label: "GitHub",
      href: s.github,
      display: pathTail(s.github),
      Icon: Github,
    });
  }
  if (s.linkedin) {
    out.push({
      label: "LinkedIn",
      href: s.linkedin,
      display: "Profile",
      Icon: Linkedin,
    });
  }
  if (s.twitter) {
    out.push({
      label: "X",
      href: s.twitter,
      display: pathTail(s.twitter),
      Icon: Twitter,
    });
  }
  if (s.website) {
    out.push({
      label: "Website",
      href: s.website,
      display: hostOf(s.website),
      Icon: Globe,
    });
  }
  return out;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function pathTail(url: string): string {
  try {
    const u = new URL(url);
    const tail = u.pathname.replace(/\/$/, "").split("/").filter(Boolean).pop();
    return tail ? `@${tail}` : hostOf(url);
  } catch {
    return url;
  }
}

function strongLine(value: string | undefined, minLen: number): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  const normalized = trimmed.toLowerCase();
  if (
    trimmed.length < minLen ||
    normalized === "building..." ||
    normalized === "builder" ||
    normalized === "student"
  ) {
    return null;
  }
  return trimmed;
}

function cap(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function toDate(v: unknown): Date {
  if (v instanceof Date) {
    return v;
  }
  if (v && typeof v === "object" && "toDate" in v) {
    return (v as { toDate: () => Date }).toDate();
  }
  if (v && typeof v === "object" && "seconds" in v) {
    return new Date((v as { seconds: number }).seconds * 1000);
  }
  const d = new Date(v as string | number);
  return isNaN(d.getTime()) ? new Date() : d;
}

function relativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);
  if (mins < 1) {
    return "Active just now";
  }
  if (mins < 60) {
    return `Active ${mins}m ago`;
  }
  if (hours < 24) {
    return `Active ${hours}h ago`;
  }
  if (days === 1) {
    return "Active yesterday";
  }
  if (days < 7) {
    return `Active ${days} days ago`;
  }
  const weeks = Math.floor(days / 7);
  if (weeks < 4) {
    return `Active ${weeks} week${weeks > 1 ? "s" : ""} ago`;
  }
  const months = Math.floor(days / 30);
  return `Active ${months} month${months !== 1 ? "s" : ""} ago`;
}
