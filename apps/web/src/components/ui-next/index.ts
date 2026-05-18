/**
 * UI Next - Buffalo component system
 * Composer-centered, soft surfaces, compact controls, and calm motion.
 */

// Core components
export { ActionButton } from "./ActionButton";
export { Button } from "./Button";
export {
  Composer,
  DEFAULT_COMPOSER_MODELS,
  useAutoResizeTextarea,
  type ComposerModel,
} from "./Composer";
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
} from "./Row";

// Status indicators
export { StatusDot, InlineBadge, StatusPill, StatBadge } from "./StatusBadge";

// Loading states
export { Skeleton } from "./Skeleton";

// Toast notifications
export { Toaster } from "./Toaster";
