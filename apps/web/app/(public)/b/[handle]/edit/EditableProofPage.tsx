"use client";

import { Reorder } from "framer-motion";
import { ArrowRight, Loader2 } from "lucide-react";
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
  Badge,
  Button,
  Card,
  CardLink,
  CardMeta,
  EmptyState,
  Skeleton,
} from "@/components/ui-next";
import {
  SECTION_LABELS,
  type ProofPageSection,
} from "@/constants/proofPageSections";
import type { Builder, Project } from "@/types/domain";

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
    router.push("/app");
  }, [router]);

  // ── Loading state ──────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="mx-auto flex max-w-[860px] flex-col gap-6 px-6 py-12 md:px-8 md:py-16">
        <div className="flex items-center gap-3 text-foreground-secondary">
          <Loader2 size={16} strokeWidth={1.5} className="animate-spin" />
          <span className="text-[13px]">Loading editor…</span>
        </div>
        <Skeleton variant="card" className="h-32" />
        <Skeleton variant="card" className="h-48" />
        <Skeleton variant="card" className="h-48" />
      </div>
    );
  }

  // ── Not authorized ─────────────────────────────────────────────────
  if (!isAuthorized || !builder) {
    return (
      <div className="mx-auto max-w-[560px] px-6 py-20 md:px-8">
        <EmptyState
          variant="error"
          title="You don't have permission to edit this page."
          description="Only the page owner can make changes. You can still view it publicly."
          action={{
            label: `View /b/${handle}`,
            href: `/b/${handle}`,
          }}
        />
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
      <div className="mx-auto flex max-w-[860px] flex-col gap-10 px-6 py-12 md:px-8 md:py-16">
        {/* Page title row. */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-lg font-semibold text-foreground">
              Editing your work
            </h1>
            <p className="mt-1 text-[13px] text-foreground-secondary">
              Changes visible to anyone with your link · buffaloprojects.com/b/
              {handle}
            </p>
          </div>
          <Button
            type="button"
            size="md"
            rightIcon={<ArrowRight />}
            onClick={() => router.push(`/b/${handle}`)}
            className="shrink-0"
          >
            Done editing
          </Button>
        </div>

        {/* ── Identity (always first, not reorderable) ──────────── */}
        <EditRegion
          onEdit={() => openDrawer("identity")}
          label="Edit identity"
          className="flex flex-col gap-5"
        >
          {/* Avatar + Name */}
          <div className="flex items-center gap-5">
            {builder.avatarUrl ? (
              <img
                src={builder.avatarUrl}
                alt={name}
                width={96}
                height={96}
                className="size-24 shrink-0 rounded-full border border-border object-cover"
              />
            ) : (
              <div className="flex size-24 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-3xl font-bold text-foreground">
                {name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <EditableField
                value={name}
                onChange={(v) => updateField("name", v)}
                placeholder="Your name"
                as="h1"
                className="text-[28px] font-semibold leading-tight text-foreground font-display tracking-tight md:text-[32px]"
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
            <Badge variant="secondary" appearance="light" size="sm">
              {builder.track === "operator" ? "Operator" : "Builder"}
            </Badge>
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
                  <Badge
                    key={tag}
                    variant="secondary"
                    appearance="light"
                    size="sm"
                  >
                    {tag}
                  </Badge>
                ))}
                {tags.length > 6 && (
                  <Badge variant="secondary" size="sm">
                    +{tags.length - 6} more
                  </Badge>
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
                <Badge asChild variant="secondary" appearance="light" size="lg">
                  <a
                    href={socialLinks.website}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Website &#8599;
                  </a>
                </Badge>
              )}
              {socialLinks.github && (
                <Badge asChild variant="secondary" appearance="light" size="lg">
                  <a
                    href={socialLinks.github}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GitHub &#8599;
                  </a>
                </Badge>
              )}
              {socialLinks.linkedin && (
                <Badge asChild variant="secondary" appearance="light" size="lg">
                  <a
                    href={socialLinks.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    LinkedIn &#8599;
                  </a>
                </Badge>
              )}
              {socialLinks.twitter && (
                <Badge asChild variant="secondary" appearance="light" size="lg">
                  <a
                    href={socialLinks.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Twitter &#8599;
                  </a>
                </Badge>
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
              <Button asChild size="md">
                <a
                  href={builder.projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  See live project &#8599;
                </a>
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-button border border-dashed border-border px-4 py-2 text-sm text-foreground-secondary">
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
          isPreviewMode={isPreviewMode}
          handle={handle}
          metricLabel={metricLabel}
          metricValue={metricValue}
        />

        {/* ── Footer ──────────────────────────────────────────────── */}
        <div className="flex flex-col gap-3 border-t border-border pt-10 text-center">
          <p className="text-xs text-foreground-secondary">
            Built with{" "}
            <Link
              href="/"
              className="text-foreground-secondary hover:text-foreground transition-colors"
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
}: SectionListProps) {
  const isEditMode = !isPreviewMode;

  // For preview mode, filter to visible only and render without drag
  if (isPreviewMode) {
    return (
      <div className="flex flex-col gap-12">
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
      className="flex flex-col gap-12"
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
    case "building-toward":
      return true; // Auto-derived; always renders a read-only routing card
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
}

function SectionContent({
  sectionId,
  builder,
  projects,
  metricLabel,
  metricValue,
}: SectionContentProps) {
  switch (sectionId) {
    case "metrics":
      // A hand-typed number with no source is an unverifiable self-claim, so
      // there's no authoring form here. Any existing metric renders read-only;
      // impact should come from the work record, not a portfolio form field.
      if (!metricValue && !metricLabel) {
        return null;
      }
      return (
        <div className="flex flex-col gap-2">
          <CardMeta>Impact</CardMeta>
          <Card variant="panel" padding="lg">
            <p className="text-2xl font-semibold text-foreground">
              {metricValue}
            </p>
            {metricLabel && (
              <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
                {metricLabel}
              </p>
            )}
          </Card>
        </div>
      );

    case "building-toward":
      // Auto-derived routing — the Buffalo grants, programs, and rooms the
      // record fits next. Not user-editable; shown read-only so arranging
      // blocks never surfaces a broken empty block.
      return (
        <div className="flex flex-col gap-2">
          <CardMeta>Building toward</CardMeta>
          <Card
            variant="note"
            padding="sm"
            className="text-sm text-foreground-secondary/50"
          >
            Auto-filled from your record — not editable here. Buffalo grants,
            programs, and rooms your work fits next appear on your live page.
          </Card>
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
        <div className="flex flex-col gap-2">
          <CardMeta>Languages</CardMeta>
          <Card variant="panel" padding="sm">
            <div className="flex flex-wrap gap-2">
              {Object.entries(builder.githubStats.languages)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 8)
                .map(([lang]) => (
                  <Badge
                    key={lang}
                    variant="secondary"
                    appearance="light"
                    size="sm"
                  >
                    {lang}
                  </Badge>
                ))}
            </div>
          </Card>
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
        <div className="flex flex-col gap-2">
          <CardMeta>Top repos</CardMeta>
          <div className="flex flex-col gap-2">
            {builder.githubStats.topRepos.slice(0, 3).map((repo) => (
              <CardLink
                key={repo.name}
                href={repo.url}
                target="_blank"
                rel="noopener noreferrer"
                padding="sm"
              >
                <span className="text-sm text-foreground/70 transition-colors group-hover/card:text-foreground">
                  {repo.name}
                </span>
                {repo.description && (
                  <p className="text-xs text-foreground-secondary mt-0.5">
                    {repo.description}
                  </p>
                )}
              </CardLink>
            ))}
          </div>
        </div>
      );

    case "journey":
      return (
        <div className="flex flex-col gap-2">
          <CardMeta>Timeline</CardMeta>
          <Card variant="note" padding="sm" className="text-sm">
            The timeline is rendered from milestones and work entries.
            <br />
            <span className="text-[10px] text-foreground-secondary/50">
              Add milestones and raw work from Now to populate this section.
            </span>
          </Card>
        </div>
      );

    case "github-activity":
      if (!builder.githubStats) {
        return null;
      }
      return (
        <div className="flex flex-col gap-2">
          <CardMeta>GitHub activity</CardMeta>
          <Card variant="note" padding="sm" className="text-sm">
            {builder.githubStats.recentCommits?.length
              ? `${builder.githubStats.recentCommits.length} recent commits`
              : "GitHub activity synced"}
            <br />
            <span className="text-[10px] text-foreground-secondary/50">
              Powered by your GitHub integration.
            </span>
          </Card>
        </div>
      );

    case "projects":
      return (
        <div className="flex flex-col gap-2">
          {projects.length > 0 ? (
            <ProjectGrid
              projects={projects.filter((p) => p.privacy !== "private")}
              handle={builder.handle}
              workEntries={[]}
              vouches={[]}
            />
          ) : (
            <>
              <CardMeta>Projects</CardMeta>
              <Card
                variant="note"
                padding="sm"
                className="text-sm text-foreground-secondary/50"
              >
                Add projects in the app to show your work here.
              </Card>
            </>
          )}
        </div>
      );

    case "vouches":
      return (
        <div className="flex flex-col gap-2">
          <CardMeta>Vouches</CardMeta>
          <Card
            variant="note"
            padding="sm"
            className="text-sm text-foreground-secondary/50"
          >
            Vouches from peers will appear here when someone endorses your work.
          </Card>
        </div>
      );

    case "opportunities":
      return (
        <div className="flex flex-col gap-2">
          <CardMeta>Matched opportunities</CardMeta>
          <Card
            variant="note"
            padding="sm"
            className="text-sm text-foreground-secondary/50"
          >
            Opportunities matching your tags will appear here.
          </Card>
        </div>
      );

    default:
      return null;
  }
}
