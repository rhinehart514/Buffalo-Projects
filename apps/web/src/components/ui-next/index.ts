/**
 * UI Next — Buffalo component system
 * Soft surfaces, compact controls, calm motion.
 */

// Buttons + inputs
export { ActionButton } from "./ActionButton";
export { AnchoredPopover } from "./AnchoredPopover";
export { Button } from "./Button";
export { Input, Select, Textarea } from "./Input";
export { DropField, type DropFieldProps } from "./DropField";
export { CatchButton, type CatchButtonProps } from "./CatchButton";
export { Switch } from "./Switch";
export { Kbd, type KbdProps } from "./Kbd";

// Surfaces + layout
export {
  Card,
  CardButton,
  CardLink,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  CardMeta,
  ChoiceCard,
  cardVariants,
  // Researched glass card layouts (Card.tsx) — composable card shapes so
  // surfaces stop hand-coding cards. (RecordCard is exported from
  // ./RecordCard, the canonical keystone object — not re-exported here to
  // avoid the name collision with Card.tsx's layout variant.)
  CardChip,
  ProofCard,
  StatCard,
  ProofLedgerCard,
  type CardChipProps,
  type ProofCardProps,
  type StatCardProps,
  type ProofLedgerCardProps,
  type ProofLedgerRow,
  type ProofLedgerGroup,
} from "./Card";
export { Section } from "./Section";
export { Display, displayVariants, type DisplayProps } from "./Display";
export {
  MaterialLayer,
  MobileActionDock,
  SourceStatusDock,
  type MaterialAction,
  type SourceDockItem,
  type SourceDockState,
} from "./Material";
export { MetricTile, PageHeader, PageShell, Surface } from "./Surface";
export { Bento, BentoTile, bentoTileVariants } from "./Bento";
export { RecordHero, type RecordHeroStat } from "./RecordHero";

// Record object — the one shared project/evidence object (the keystone).
// Content objects use the Bento expressive register (PRIMITIVES.md §0a):
// RecordCard composes on BentoTile, never the flat Surface/Card hairline.
export {
  RecordCard,
  type RecordCardProps,
  type RecordCardVariant,
  type RecordCardStatus,
  type RecordCardMode,
  type RecordEvidenceEntry,
  type RecordEvidenceKind,
  type RecordProvenance,
} from "./RecordCard";

export { AddNextSlot } from "./AddNextSlot";
export { Rail, RailItem, RailSection, railVariants } from "./Rail";

// GlassCard fully migrated to Surface variant="glass" — primitive removed.

// Status + chips + filters + rows
export { Badge, badgeVariants } from "./Badge";
export { Chip, SkillChip, TagChip, AvatarChip } from "./Chip";
export { Icon, type IconName, type IconProps, type IconWeight } from "./Icon";
export { Filter, FilterGroup } from "./Filter";
export {
  Row,
  OpportunityRow,
  ActivityRow,
  ActionItemRow,
  MilestoneRow,
  ProjectRow,
  EvidenceRow,
  SourceHealthRow,
  SignalNextAction,
  type RowProps,
} from "./Row";
export { RowGroup, type RowGroupProps } from "./RowGroup";
export {
  StatusDot,
  StatusGlyph,
  StatBadge,
  StatusTag,
  type TelemetryTone,
} from "./StatusBadge";
export { VelocityGraph, type VelocityDay } from "./VelocityGraph";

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

// Command palette — the ⌘K keyboard-first spine
export {
  CommandMenu,
  CommandRoot,
  type CommandMenuProps,
  type CommandMenuItem,
  type CommandMenuGroup,
  type CommandItemKind,
} from "./CommandMenu";

// Machine surface — the agent-readable JSON twin, presented as branded design
export { JsonTwin, type JsonTwinProps } from "./JsonTwin";

// Trust primitives — readiness gates + send kits
export {
  DefaultSendKitActions,
  ReadinessGate,
  SendKit,
  TrustGapCard,
  type ReadinessCheck,
} from "./TrustPrimitives";

// Public work record surfaces — /b/[handle] + /b/[handle]/[project]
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

// Routing inbox + record backing + owner vouch state
export {
  MatchCard,
  type Match,
  type MatchCardProps,
  type MatchOpportunity,
  type MatchOpportunityType,
  type MatchFit,
} from "./MatchCard";
export {
  ProvenanceSummary,
  type ProvenanceCounts,
  type ProvenanceSummaryProps,
} from "./ProvenanceSummary";
export {
  OwnerVouchPanel,
  type OwnerVouchItem,
  type OwnerVouchPanelProps,
} from "./OwnerVouchPanel";

// Loading + empty
export { EmptyState } from "./EmptyState";
export { Skeleton } from "./Skeleton";

// Toast notifications
export { Toaster } from "./Toaster";
