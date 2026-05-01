"use client";

import { IconLoader2 } from "@tabler/icons-react";
import { Reorder } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { ProjectGrid } from "../components/ProjectGrid";

import { EditableField } from "./EditableField";
import { EditableSection } from "./EditableSection";
import { EditableTags } from "./EditableTags";
import { EditToolbar } from "./EditToolbar";
import { SectionEditorDrawer, type EditTarget } from "./SectionEditorDrawer";
import { EditRegion } from "./SideDrawer";
import { usePageEditor } from "./usePageEditor";

import {
  SECTION_LABELS,
  type ProofPageSection,
} from "@/constants/proofPageSections";
import type { Builder, Project } from "@/types/accelerator";

interface Props {
  handle: string;
}

/** Get effective value: draft override or builder base */
function eff<K extends keyof Builder>(
  builder: Builder | null,
  draft: Partial<Builder>,
  key: K,
): Builder[K] | undefined {
  if (key in draft) {
    return draft[key] as Builder[K];
  }
  return builder?.[key];
}

export function EditableProofPage({ handle }: Props) {
  const router = useRouter();
  const {
    builder,
    projects,
    draft,
    updateField,
    saveStatus,
    isPreviewMode,
    togglePreview,
    sectionItems,
    setSectionItems,
    toggleSectionVisibility,
    loading,
    isAuthorized,
  } = usePageEditor(handle);

  const [drawerTarget, setDrawerTarget] = useState<EditTarget>(null);
  const openDrawer = useCallback((t: EditTarget) => setDrawerTarget(t), []);
  const closeDrawer = useCallback(() => setDrawerTarget(null), []);

  const handleExit = useCallback(() => {
    router.push("/dashboard");
  }, [router]);

  // ── Loading state ──────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex items-center gap-3 text-foreground-secondary">
          <IconLoader2 size={20} className="animate-spin" />
          <span className="text-sm">Loading editor...</span>
        </div>
      </div>
    );
  }

  // ── Not authorized ─────────────────────────────────────────────────
  if (!isAuthorized || !builder) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <p className="text-sm text-foreground-secondary">
            You don&apos;t have permission to edit this page.
          </p>
          <Link
            href={`/b/${handle}`}
            className="text-sm text-primary hover:text-primary-hover transition-colors"
          >
            View the public page &rarr;
          </Link>
        </div>
      </div>
    );
  }

  const isEditMode = !isPreviewMode;

  // ── Effective values ───────────────────────────────────────────────
  const name = (eff(builder, draft, "name") as string) ?? builder.name;
  const oneLiner =
    (eff(builder, draft, "oneLiner") as string) ?? builder.oneLiner ?? "";
  const bio = (eff(builder, draft, "bio") as string) ?? builder.bio ?? "";
  const tags = (eff(builder, draft, "tags") as string[]) ?? builder.tags ?? [];
  const metricLabel =
    (eff(builder, draft, "metricLabel") as string) ?? builder.metricLabel ?? "";
  const metricValue =
    (eff(builder, draft, "metricValue") as string) ?? builder.metricValue ?? "";
  const socialLinks =
    eff(builder, draft, "socialLinks") ?? builder.socialLinks ?? {};

  return (
    <>
      <div className="mx-auto px-6 md:px-8 py-12 md:py-16 max-w-[860px] space-y-10">
        {/* Page title row — "Editing your project page" + Done */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-lg font-semibold text-foreground">
              Editing your project page
            </h1>
            <p className="mt-1 text-[13px] text-foreground-secondary">
              Changes visible to anyone with your link · buffaloprojects.com/b/
              {handle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/b/${handle}`)}
            className="shrink-0 rounded-xl bg-foreground px-5 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-90"
            style={{ boxShadow: "0 4px 16px rgba(59,130,246,0.15)" }}
          >
            Done editing
          </button>
        </div>

        {/* ── Identity (always first, not reorderable) ──────────── */}
        <EditRegion
          onEdit={() => openDrawer("identity")}
          label="Edit identity"
          className="space-y-5"
        >
          {/* Avatar + Name */}
          <div className="flex items-center gap-5">
            {builder.avatarUrl ? (
              <img
                src={builder.avatarUrl}
                alt={name}
                width={96}
                height={96}
                className="h-24 w-24 rounded-full object-cover border border-glass-border shrink-0"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/15 border border-primary/20 text-3xl font-bold text-primary shrink-0">
                {name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <EditableField
                value={name}
                onChange={(v) => updateField("name", v)}
                placeholder="Your name"
                as="h1"
                className="text-3xl md:text-4xl font-semibold text-foreground font-display tracking-tight"
                disabled={isPreviewMode}
                maxLength={100}
              />
              <div className="mt-1">
                <EditableField
                  value={oneLiner}
                  onChange={(v) => updateField("oneLiner", v)}
                  placeholder="One-liner about what you do"
                  as="p"
                  className="text-base text-foreground-secondary"
                  disabled={isPreviewMode}
                  maxLength={200}
                />
              </div>
            </div>
          </div>

          {/* Badges (read-only in editor) */}
          <div className="flex flex-wrap items-center gap-2">
            {builder.cohort && (
              <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium text-primary">
                {builder.cohort}
              </span>
            )}
            <span className="rounded-full border border-glass-border bg-glass-fill px-2.5 py-0.5 text-[10px] font-medium text-foreground-secondary uppercase tracking-wider">
              {builder.track === "operator" ? "Operator" : "Builder"}
            </span>
          </div>

          {/* Tags */}
          {isEditMode ? (
            <EditableTags
              tags={tags}
              onChange={(newTags) => updateField("tags", newTags)}
            />
          ) : (
            tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {tags.slice(0, 6).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-primary/10 border border-primary/20 px-3 py-1 text-xs text-primary"
                  >
                    {tag}
                  </span>
                ))}
                {tags.length > 6 && (
                  <span className="rounded-full bg-glass-fill-elevated border border-glass-border px-3 py-1 text-xs text-foreground-secondary">
                    +{tags.length - 6} more
                  </span>
                )}
              </div>
            )
          )}

          {/* Bio */}
          <EditableField
            value={bio}
            onChange={(v) => updateField("bio", v)}
            placeholder="Tell visitors about yourself and what you're building..."
            as="p"
            className="text-sm text-foreground-secondary leading-relaxed"
            multiline
            disabled={isPreviewMode}
            maxLength={2000}
          />
        </EditRegion>

        {/* ── Social links region ─────────────────────────────────── */}
        <EditRegion
          onEdit={() => openDrawer("social")}
          label="Edit social links"
        >
          {socialLinks && Object.values(socialLinks).some(Boolean) ? (
            <div className="flex flex-wrap gap-3">
              {socialLinks.website && (
                <a
                  href={socialLinks.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-xs text-foreground-secondary hover:text-foreground/70 hover:border-glass-border-hover transition-colors"
                >
                  Website &#8599;
                </a>
              )}
              {socialLinks.github && (
                <a
                  href={socialLinks.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-xs text-foreground-secondary hover:text-foreground/70 hover:border-glass-border-hover transition-colors"
                >
                  GitHub &#8599;
                </a>
              )}
              {socialLinks.linkedin && (
                <a
                  href={socialLinks.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-xs text-foreground-secondary hover:text-foreground/70 hover:border-glass-border-hover transition-colors"
                >
                  LinkedIn &#8599;
                </a>
              )}
              {socialLinks.twitter && (
                <a
                  href={socialLinks.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-glass-border bg-glass-fill px-3 py-1.5 text-xs text-foreground-secondary hover:text-foreground/70 hover:border-glass-border-hover transition-colors"
                >
                  Twitter &#8599;
                </a>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-foreground-secondary">
              Add your social links so visitors can find you everywhere.
            </p>
          )}
        </EditRegion>

        {/* ── Live project region ─────────────────────────────────── */}
        <EditRegion
          onEdit={() => openDrawer("project")}
          label="Edit live project"
        >
          <div className="flex items-center gap-3">
            {builder.projectUrl ? (
              <a
                href={builder.projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary text-foreground px-6 py-2.5 text-sm font-medium hover:bg-primary-hover transition-colors"
              >
                See live project &#8599;
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-glass-border px-6 py-2.5 text-sm text-foreground-secondary">
                Add your project URL
              </span>
            )}
          </div>
        </EditRegion>

        {/* ── Ordered sections ──────────────────────────────────────── */}
        <SectionList
          sectionItems={sectionItems}
          setSectionItems={setSectionItems}
          toggleSectionVisibility={toggleSectionVisibility}
          builder={builder}
          projects={projects}
          draft={draft}
          updateField={updateField}
          isPreviewMode={isPreviewMode}
          handle={handle}
          metricLabel={metricLabel}
          metricValue={metricValue}
        />

        {/* ── Footer ──────────────────────────────────────────────── */}
        <div className="border-t border-glass-border pt-10 text-center space-y-3">
          <p className="text-xs text-foreground-secondary">
            Built with{" "}
            <Link
              href="/"
              className="text-foreground-secondary hover:text-primary transition-colors"
            >
              Buffalo
            </Link>
          </p>
        </div>
      </div>

      {/* ── Edit Toolbar ──────────────────────────────────────────── */}
      <EditToolbar
        saveStatus={saveStatus}
        isPreviewMode={isPreviewMode}
        onTogglePreview={togglePreview}
        onExit={handleExit}
        handle={handle}
      />

      {/* ── Right-side section editor drawer ───────────────────────── */}
      <SectionEditorDrawer
        target={drawerTarget}
        builder={builder}
        draft={draft}
        onClose={closeDrawer}
        updateField={updateField}
      />
    </>
  );
}

// ── Section List (with drag-and-drop) ──────────────────────────────

interface SectionListProps {
  sectionItems: Array<{ id: ProofPageSection; visible: boolean }>;
  setSectionItems: (
    items: Array<{ id: ProofPageSection; visible: boolean }>,
  ) => void;
  toggleSectionVisibility: (id: string) => void;
  builder: Builder;
  projects: Project[];
  draft: Partial<Builder>;
  updateField: (field: string, value: unknown) => void;
  isPreviewMode: boolean;
  handle: string;
  metricLabel: string;
  metricValue: string;
}

function SectionList({
  sectionItems,
  setSectionItems,
  toggleSectionVisibility,
  builder,
  projects,
  isPreviewMode,
  metricLabel,
  metricValue,
  updateField,
}: SectionListProps) {
  const isEditMode = !isPreviewMode;

  // For preview mode, filter to visible only and render without drag
  if (isPreviewMode) {
    return (
      <div className="space-y-12">
        {sectionItems
          .filter((item) => item.visible)
          .map((item) => (
            <SectionContent
              key={item.id}
              sectionId={item.id}
              builder={builder}
              projects={projects}
              metricLabel={metricLabel}
              metricValue={metricValue}
              updateField={updateField}
              isPreviewMode={true}
            />
          ))}
      </div>
    );
  }

  // Edit mode — show all sections with reorder
  return (
    <Reorder.Group
      axis="y"
      values={sectionItems}
      onReorder={setSectionItems}
      className="space-y-12"
    >
      {sectionItems.map((item) => (
        <Reorder.Item
          key={item.id}
          value={item}
          className="list-none"
          dragListener={isEditMode}
        >
          <EditableSection
            id={item.id}
            label={SECTION_LABELS[item.id]}
            visible={item.visible}
            onToggleVisibility={() => toggleSectionVisibility(item.id)}
            disabled={isPreviewMode}
            isEmpty={!sectionHasContent(item.id, builder, projects)}
          >
            <SectionContent
              sectionId={item.id}
              builder={builder}
              projects={projects}
              metricLabel={metricLabel}
              metricValue={metricValue}
              updateField={updateField}
              isPreviewMode={false}
            />
          </EditableSection>
        </Reorder.Item>
      ))}
    </Reorder.Group>
  );
}

// ── Section content placeholder renderer ───────────────────────────

function sectionHasContent(
  sectionId: string,
  builder: Builder,
  projects: Project[] = [],
): boolean {
  switch (sectionId) {
    case "languages":
      return !!(
        builder.githubStats?.languages &&
        Object.keys(builder.githubStats.languages).length > 0
      );
    case "top-repos":
      return !!(
        builder.githubStats?.topRepos && builder.githubStats.topRepos.length > 0
      );
    case "projects":
      return projects.length > 0 || !!builder.projectUrl;
    case "vouches":
      return false; // Can't check from builder data alone
    case "journey":
      return true; // Always has content
    case "github-activity":
      return !!builder.githubStats;
    case "metrics":
      return !!(builder.metricLabel && builder.metricValue);
    case "opportunities":
      return (builder.tags?.length ?? 0) > 0;
    default:
      return false;
  }
}

interface SectionContentProps {
  sectionId: ProofPageSection;
  builder: Builder;
  projects: Project[];
  metricLabel: string;
  metricValue: string;
  updateField: (field: string, value: unknown) => void;
  isPreviewMode: boolean;
}

function SectionContent({
  sectionId,
  builder,
  projects,
  metricLabel,
  metricValue,
  updateField,
  isPreviewMode,
}: SectionContentProps) {
  switch (sectionId) {
    case "metrics":
      return (
        <div className="space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
            IMPACT
          </p>
          <div className="rounded-xl border border-glass-border bg-glass-fill p-6">
            <EditableField
              value={metricValue}
              onChange={(v) => updateField("metricValue", v)}
              placeholder="42"
              as="p"
              className="text-3xl font-bold text-foreground"
              disabled={isPreviewMode}
              maxLength={50}
            />
            <div className="mt-1">
              <EditableField
                value={metricLabel}
                onChange={(v) => updateField("metricLabel", v)}
                placeholder="users served"
                as="p"
                className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary"
                disabled={isPreviewMode}
                maxLength={100}
              />
            </div>
          </div>
        </div>
      );

    case "languages":
      if (
        !builder.githubStats?.languages ||
        Object.keys(builder.githubStats.languages).length === 0
      ) {
        return null;
      }
      return (
        <div className="space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
            LANGUAGES
          </p>
          <div className="rounded-lg border border-glass-border bg-glass-fill p-4">
            <div className="flex flex-wrap gap-2">
              {Object.entries(builder.githubStats.languages)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 8)
                .map(([lang]) => (
                  <span
                    key={lang}
                    className="rounded-full bg-glass-fill-elevated px-2.5 py-0.5 text-xs text-foreground-secondary"
                  >
                    {lang}
                  </span>
                ))}
            </div>
          </div>
        </div>
      );

    case "top-repos":
      if (
        !builder.githubStats?.topRepos ||
        builder.githubStats.topRepos.length === 0
      ) {
        return null;
      }
      return (
        <div className="space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
            TOP REPOS
          </p>
          <div className="space-y-2">
            {builder.githubStats.topRepos.slice(0, 3).map((repo) => (
              <div
                key={repo.name}
                className="rounded-lg border border-glass-border bg-glass-fill px-4 py-3"
              >
                <a
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-foreground/70 hover:text-primary transition-colors"
                >
                  {repo.name}
                </a>
                {repo.description && (
                  <p className="text-xs text-foreground-secondary mt-0.5">
                    {repo.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      );

    case "journey":
      return (
        <div className="space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
            JOURNEY
          </p>
          <div className="rounded-lg border border-glass-border bg-glass-fill p-4 text-sm text-foreground-secondary">
            Journey timeline is rendered from milestones and work entries.
            <br />
            <span className="text-[10px] text-foreground-secondary/50">
              Add milestones and log work from the dashboard to populate this
              section.
            </span>
          </div>
        </div>
      );

    case "github-activity":
      if (!builder.githubStats) {
        return null;
      }
      return (
        <div className="space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
            GITHUB ACTIVITY
          </p>
          <div className="rounded-lg border border-glass-border bg-glass-fill p-4 text-sm text-foreground-secondary">
            {builder.githubStats.recentCommits?.length
              ? `${builder.githubStats.recentCommits.length} recent commits`
              : "GitHub activity synced"}
            <br />
            <span className="text-[10px] text-foreground-secondary/50">
              Powered by your GitHub integration.
            </span>
          </div>
        </div>
      );

    case "projects":
      return (
        <div className="space-y-2">
          {projects.length > 0 ? (
            <ProjectGrid
              projects={projects.filter((p) => p.privacy !== "private")}
              handle={builder.handle}
              workEntries={[]}
              vouches={[]}
            />
          ) : (
            <>
              <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
                PROJECTS
              </p>
              <div className="rounded-lg border border-glass-border bg-glass-fill p-4 text-sm text-foreground-secondary/50">
                Add projects in the dashboard to show your work here.
              </div>
            </>
          )}
        </div>
      );

    case "vouches":
      return (
        <div className="space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
            VOUCHES
          </p>
          <div className="rounded-lg border border-glass-border bg-glass-fill p-4 text-sm text-foreground-secondary/50">
            Vouches from peers will appear here when someone endorses your work.
          </div>
        </div>
      );

    case "opportunities":
      return (
        <div className="space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
            MATCHED OPPORTUNITIES
          </p>
          <div className="rounded-lg border border-glass-border bg-glass-fill p-4 text-sm text-foreground-secondary/50">
            Opportunities matching your tags will appear here.
          </div>
        </div>
      );

    default:
      return null;
  }
}
