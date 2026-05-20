/**
 * UI Next — Buffalo component system
 * Soft surfaces, compact controls, calm motion.
 */

// Buttons + inputs
export { ActionButton } from "./ActionButton";
export { Button } from "./Button";
export { Input, Textarea } from "./Input";
export { Switch } from "./Switch";
export { VoiceInput } from "./VoiceInput";

// Surfaces + layout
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
export { Section } from "./Section";
export { MetricTile, PageHeader, PageShell, Surface } from "./Surface";
export { Rail, RailItem, RailSection, railVariants } from "./Rail";

// Glass card — legacy primitive, still consumed by /app HomeScreen,
// ProjectDetailScreen, SettingsScreen, ProjectTeamSection. To be migrated
// to Surface/Card; do not add new consumers.
export {
  GlassCard,
  StatCard,
  SessionCard,
  VouchCard,
  ProjectCard,
} from "./GlassCard";

// Status + chips + filters + rows
export { Badge, BadgeButton, BadgeDot, Dot, badgeVariants } from "./Badge";
export { Chip, SkillChip, TagChip, AvatarChip } from "./Chip";
export { Filter, FilterGroup } from "./Filter";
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
export { StatusDot, InlineBadge, StatusPill, StatBadge } from "./StatusBadge";

// Drawers + dialogs + menus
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

// Trust primitives — readiness gates + send kits
export {
  DefaultSendKitActions,
  ReadinessGate,
  SendKit,
  TrustGapCard,
  type ReadinessCheck,
} from "./TrustPrimitives";

// Public proof surfaces — /b/[handle] + /b/[handle]/[project]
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

// Loading + empty
export { EmptyState } from "./EmptyState";
export { Skeleton } from "./Skeleton";

// Discovery
export { DiscoverCard } from "./DiscoverCard";

// Toast notifications
export { Toaster } from "./Toaster";
