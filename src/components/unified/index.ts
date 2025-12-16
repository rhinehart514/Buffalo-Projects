/**
 * Unified Design System - Single Import Point
 * Buffalo Projects Design System v2 - "Effortless Premium"
 *
 * Import everything from here for consistency
 * Example: import { Button, Card, StatCard } from "@/components/unified"
 *
 * MIGRATION COMPLETE: DS v2 components are now the default exports
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CORE UI COMPONENTS - Design System v2 (with motion)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Button - DS v2 with variants, sizes, motion
export { Button } from "../../design-system/components/Button";
export type {
  ButtonProps,
  ButtonVariant,
  ButtonSize,
} from "../../design-system/components/Button";

// Card - DS v2 with variants, padding options, motion
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "../../design-system/components/Card";
export type {
  CardProps,
  CardVariant,
  CardPadding,
  CardHeaderProps,
  CardTitleProps,
  CardDescriptionProps,
  CardContentProps,
  CardFooterProps,
} from "../../design-system/components/Card";

// Input - DS v2 with labels, form fields
export {
  Input,
  Textarea,
  Label,
  FormField,
} from "../../design-system/components/Input";
export type {
  InputProps,
  TextareaProps,
  LabelProps,
  FormFieldProps,
} from "../../design-system/components/Input";

// Badge - DS v2 with variants, groups, status indicators
export {
  Badge,
  BadgeGroup,
  StatusBadge,
  TagBadge,
} from "../../design-system/components/Badge";
export type {
  BadgeProps,
  BadgeGroupProps,
  BadgeVariant,
  BadgeSize,
  StatusBadgeProps,
  TagBadgeProps,
} from "../../design-system/components/Badge";

// Avatar - DS v2 with groups, name display
export {
  Avatar,
  AvatarGroup,
  AvatarWithName,
} from "../../design-system/components/Avatar";
export type {
  AvatarProps,
  AvatarGroupProps,
  AvatarWithNameProps,
  AvatarSize,
} from "../../design-system/components/Avatar";

// Tooltip - DS v2 with rich content, shortcuts
export {
  Tooltip,
  InfoTooltip,
  TooltipTitle,
  TooltipDescription,
  ShortcutTooltip,
} from "../../design-system/components/Tooltip";
export type {
  TooltipProps,
  TooltipPosition,
  TooltipAlign,
  InfoTooltipProps,
  TooltipTitleProps,
  TooltipDescriptionProps,
  ShortcutTooltipProps,
} from "../../design-system/components/Tooltip";

// Dropdown - DS v2 custom dropdown (rename to avoid conflict)
export {
  Dropdown as DSDropdown,
  Select as DSSelect,
  ActionMenu,
  useDropdown,
} from "../../design-system/components/Dropdown";
export type {
  DropdownOption,
  DropdownProps as DSDropdownProps,
  SelectProps as DSSelectProps,
  MenuAction,
  ActionMenuProps,
} from "../../design-system/components/Dropdown";

// Tabs - DS v2 custom tabs (rename to avoid conflict)
export {
  Tabs as DSTabs,
  TabPanel,
  SimpleTabs,
  useTabs,
} from "../../design-system/components/Tabs";
export type {
  Tab,
  TabsProps as DSTabsProps,
  TabsVariant,
  TabsSize,
  TabPanelProps,
  SimpleTabsProps,
} from "../../design-system/components/Tabs";

// Toast - DS v2 with provider, hook
export {
  ToastProvider,
  useToast,
  toast,
  setGlobalToastHandler,
} from "../../design-system/components/Toast";
export type {
  Toast as ToastType,
  ToastOptions,
  ToastType as ToastVariant,
  ToastPosition,
  ToastProviderProps,
} from "../../design-system/components/Toast";

// Progress - DS v2 with bar, circular, steps
export {
  ProgressBar,
  CircularProgress,
  StepProgress,
  ProgressRing,
} from "../../design-system/components/Progress";
export type {
  ProgressBarProps,
  ProgressVariant,
  ProgressSize,
  CircularProgressProps,
  Step,
  StepProgressProps,
  ProgressRingProps,
} from "../../design-system/components/Progress";

// Modal - DS v2 with motion
export {
  Modal,
  ModalHeader,
  ModalContent,
  ModalFooter,
} from "../../design-system/components/Modal";
export type {
  ModalProps,
  ModalHeaderProps,
  ModalContentProps,
  ModalFooterProps,
} from "../../design-system/components/Modal";

// ProjectCard - DS v2 with status, skeleton
export {
  ProjectCard as DSProjectCard,
  ProjectCardSkeleton as DSProjectCardSkeleton,
  CreateProjectCard as DSCreateProjectCard,
} from "../../design-system/components/ProjectCard";
export type {
  ProjectCardProps as DSProjectCardProps,
  ProjectStatus as DSProjectCardStatus,
  CreateProjectCardProps as DSCreateProjectCardProps,
} from "../../design-system/components/ProjectCard";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SHADCN/UI PRIMITIVES - For complex components not yet in DS v2
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Dialog (use shadcn until DS v2 Modal is fully featured)
export {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";

// Alert
export { Alert, AlertDescription, AlertTitle } from "../ui/alert";

// Select (shadcn - primary export for controlled select with children)
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

// DropdownMenu (shadcn - for complex menus)
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

// Avatar primitives (for custom implementations)
export {
  Avatar as AvatarPrimitive,
  AvatarFallback,
  AvatarImage,
} from "../ui/avatar";

// Tabs (shadcn - primary export for controlled tabs with children)
export { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

// Sheet
export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "../ui/sheet";

// ScrollArea
export { ScrollArea, ScrollBar } from "../ui/scroll-area";

// Separator
export { Separator } from "../ui/separator";

// Toaster (Sonner - for existing toast integrations)
export { Toaster } from "../ui/sonner";

// TextHoverEffect
export { TextHoverEffect } from "../ui/text-hover-effect";

// Skeleton (shadcn version)
export { Skeleton } from "../ui/Skeleton";

// Switch
export { Switch } from "../ui/switch";

// Progress (shadcn version - for simple cases)
export { Progress } from "../ui/progress";

// FeatureCard (legacy)
export { FeatureCard } from "../ui/card";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO COMPONENTS - Custom pattern components
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export { StatCard } from "../buffalo/stat-card";
export { EmptyState } from "../buffalo/empty-state";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROJECT COMPONENTS - Project/workspace display components
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export { ProjectCard } from "../projects/ProjectCard";
export {
  ProjectCardSkeleton,
  ProjectCardSkeletonGrid,
} from "../projects/ProjectCardSkeleton";

// Project Detail Page Components - Visual-first showcase
export { ProjectDetailPage } from "../projects/ProjectDetailPage";
export { ProjectHero } from "../projects/ProjectHero";
export { ProjectLinks } from "../projects/ProjectLinks";
export { ProjectGallery } from "../projects/ProjectGallery";
export { ProjectStats } from "../projects/ProjectStats";
export { ProjectAbout } from "../projects/ProjectAbout";
export { ProjectBMC } from "../projects/ProjectBMC";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MOTION - Animation components
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export {
  HeroGradients,
  RevealText,
  ScrollReveal,
  ScrollRevealList,
  ScrollRevealItem,
  FloatingCard,
  SlideIn,
} from "../motion";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TOKENS - Design system tokens
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export { ANIMATIONS } from "../../lib/animations";
export {
  SPACING,
  PADDING,
  PADDING_X,
  PADDING_Y,
  TYPOGRAPHY,
  RADIUS,
  SHADOW,
  BORDER,
  BACKGROUND,
  TRANSITION,
  LAYOUT,
  PATTERNS,
} from "../../lib/tokens";

// Workspace-specific tokens
export {
  CANVAS_BLOCK,
  PIVOT,
  WORKSPACE_SURFACE,
  STAGE_COLORS,
} from "../../tokens/semantic/components";

// DS v2 Tokens
export {
  colors,
  spacing,
  radius,
  durationSeconds,
  easing,
  spring,
  recipes,
} from "../../design-system/tokens";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DESIGN SYSTEM V2 - Layouts & Patterns
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Layouts
export {
  DashboardLayout,
  PageHeader,
  ContentGrid,
  ProjectGrid,
  Section,
  SidebarCard,
} from "../../design-system/layouts";

// Empty States
export {
  EmptyState as DSEmptyState,
  NoProjectsEmptyState,
  NoResultsEmptyState,
} from "../../design-system/patterns";

// Loading States
export {
  Skeleton as DSSkeleton,
  SkeletonShimmer,
  Spinner,
  PageLoading,
  DashboardSkeleton,
  CardSkeleton,
} from "../../design-system/patterns";

// Success States
export { SuccessState, PublishSuccess } from "../../design-system/patterns";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LEGACY EXPORTS - For backwards compatibility during migration
// These are the old ui-next components, use sparingly
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export { Button as LegacyButton } from "../ui-next";
export {
  Card as LegacyCard,
  CardHeader as LegacyCardHeader,
  CardTitle as LegacyCardTitle,
  CardDescription as LegacyCardDescription,
  CardContent as LegacyCardContent,
  CardFooter as LegacyCardFooter,
} from "../ui-next";
export { Badge as LegacyBadge, Dot } from "../ui-next";
export { Input as LegacyInput, Textarea as LegacyTextarea } from "../ui-next";
