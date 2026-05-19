/**
 * UI Next - Buffalo component system
 * Composer-centered, soft surfaces, compact controls, and calm motion.
 */

// Core components
export { ActionButton } from "./ActionButton";
export { Button } from "./Button";
export { CoreObjectFrame } from "./CoreObjectFrame";
export {
  Composer,
  DEFAULT_COMPOSER_MODELS,
  useAutoResizeTextarea,
  type ComposerModel,
} from "./Composer";
export {
  DEFAULT_PROJECT_COMPOSER_ACTIONS,
  DEFAULT_PROJECT_COMPOSER_MODES,
  ProjectComposer,
  type ProjectComposerAction,
  type ProjectComposerApproval,
  type ProjectComposerMode,
  type ProjectComposerModeId,
} from "./ProjectComposer";
export { Gravity, MatterBody, type GravityRef } from "./Gravity";
export { IconGrid, type IconGridItem } from "./IconGrid";

export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  CardMeta,
  cardVariants,
} from "./Card";

export { Input, Textarea } from "./Input";
export { Switch } from "./Switch";
export { VoiceInput } from "./VoiceInput";

export { Badge, BadgeButton, BadgeDot, Dot, badgeVariants } from "./Badge";

export { Section } from "./Section";
export { MetricTile, PageHeader, PageShell, Surface } from "./Surface";
export { Rail, RailItem, RailSection, railVariants } from "./Rail";
export {
  InspectionDrawer,
  WorkspaceRegion,
  WorkspaceShell,
  shellVariants,
} from "./WorkspaceShell";
export {
  DefaultSendKitActions,
  ReadinessGate,
  SendKit,
  TrustGapCard,
  type ReadinessCheck,
} from "./TrustPrimitives";
export {
  EvidenceRail,
  ProjectClaimHeader,
  ProofTimeline,
  type EvidenceRailProps,
  type ProjectClaimHeaderProps,
  type ProjectReadinessState,
  type ProjectVisibilityState,
  type ProofTimelineEvidence,
  type ProofTimelineMilestone,
  type ProofTimelineProps,
  type ProofTimelineQuestion,
} from "./ProjectProofWorkspace";
export {
  FeaturedProjectProof,
  PublicProjectHero,
  PublicProofTimeline,
  VouchBlock,
  type FeaturedProjectProofProps,
  type PublicProjectHeroProps,
  type PublicProofTimelineProps,
  type PublicProofVisibility,
  type VouchBlockProps,
  type VouchBlockState,
} from "./PublicProofSurfaces";
export {
  EvidenceReviewDrawer,
  OperatorQueueTable,
  SupportActionRow,
  type EvidenceReviewDrawerProps,
  type OperatorQueueItem,
  type OperatorQueueTableProps,
  type SupportActionRowProps,
} from "./OperatorSurfaces";
export { EmptyState } from "./EmptyState";
export { Drawer } from "./Drawer";
export { ConfirmDialog } from "./Dialog";
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./DropdownMenu";

// Proof and workspace card variants
export {
  GlassCard,
  StatCard,
  SessionCard,
  VouchCard,
  ProjectCard,
} from "./GlassCard";

// Chips
export { Chip, SkillChip, TagChip, AvatarChip } from "./Chip";

// Filters
export { Filter, FilterGroup } from "./Filter";

// Row components
export {
  OpportunityRow,
  ActivityRow,
  ActionItemRow,
  MilestoneRow,
  ProjectRow,
  EvidenceRow,
  SourceHealthRow,
  SignalNextAction,
} from "./Row";

// Status indicators
export { StatusDot, InlineBadge, StatusPill, StatBadge } from "./StatusBadge";

// Loading states
export { Skeleton } from "./Skeleton";

// Discovery
export { DiscoverCard } from "./DiscoverCard";

// Patterns
export { HexagonPattern } from "./HexagonPattern";

// Spotlight cards
export { SpotlightCard, ProofPagePreview } from "./SpotlightCard";

// Toast notifications
export { Toaster } from "./Toaster";
