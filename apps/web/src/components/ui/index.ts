/**
 * Buffalo component system — solid surfaces, compact controls, calm motion.
 */

// Buttons + inputs
export { AnchoredPopover } from "./AnchoredPopover";
export { Alert, type AlertProps } from "./Alert";
export { Button } from "./Button";
export { Checkbox, type CheckboxProps } from "./Checkbox";
export { Input } from "./Input";
export { Select } from "./Select";
export { Textarea } from "./Textarea";
export { DropField, type DropFieldProps } from "./DropField";
export { Switch } from "./Switch";
export { Kbd, type KbdProps } from "./Kbd";
export {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsIndicator,
  TabsContent,
} from "./Tabs";
export {
  SegmentedControl,
  type SegmentedControlProps,
  type SegmentOption,
} from "./SegmentedControl";
export { Combobox, type ComboboxOption, type ComboboxProps } from "./Combobox";
export { Disclosure, type DisclosureProps } from "./Disclosure";
export { Tooltip, type TooltipProps } from "./Tooltip";
export {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "./Field";
export { InputGroup, InputGroupAddon, InputGroupInput } from "./InputGroup";
export { ButtonGroup } from "./ButtonGroup";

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
  cardVariants,
} from "./Card";
export { ChoiceCard, type ChoiceCardProps } from "./ChoiceCard";
export { CardChip, type CardChipProps } from "./CardChip";
export { ProofCard, type ProofCardProps } from "./ProofCard";
export { StatCard, type StatCardProps } from "./StatCard";
export {
  ProofLedgerCard,
  type ProofLedgerCardProps,
  type ProofLedgerRow,
  type ProofLedgerGroup,
} from "./ProofLedgerCard";
export { Section } from "./Section";
export { Display, displayVariants, type DisplayProps } from "./Display";
export { MaterialLayer, type MaterialLayerProps } from "./MaterialLayer";
export { MobileActionDock, type MaterialAction } from "./MobileActionDock";
export {
  SourceStatusDock,
  type SourceDockItem,
  type SourceDockState,
  type SourceStatusDockProps,
} from "./SourceStatusDock";
export { MetricTile, PageHeader, PageShell, Surface } from "./Surface";
export { Bento, BentoTile, bentoTileVariants } from "./Bento";
export { RecordHero, type RecordHeroStat } from "./RecordHero";
export {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "./Item";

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

// Status + chips + filters + rows
export { Badge, badgeVariants } from "./Badge";
export { Chip, SkillChip, TagChip, AvatarChip } from "./Chip";
export { Icon, type IconName, type IconProps, type IconWeight } from "./Icon";
export { Filter, FilterGroup } from "./Filter";
export { Row, type RowProps, type RowTone } from "./Row";
export { OpportunityRow, type OpportunityRowProps } from "./OpportunityRow";
export {
  ActivityRow,
  type ActivityRowProps,
  type ActivityType,
} from "./ActivityRow";
export { ActionItemRow, type ActionItemRowProps } from "./ActionItemRow";
export { MilestoneRow, type MilestoneRowProps } from "./MilestoneRow";
export { ProjectRow, type ProjectRowProps } from "./ProjectRow";
export { EvidenceRow, type EvidenceRowProps } from "./EvidenceRow";
export { SourceHealthRow, type SourceHealthRowProps } from "./SourceHealthRow";
export {
  SignalNextAction,
  type SignalNextActionProps,
} from "./SignalNextAction";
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
