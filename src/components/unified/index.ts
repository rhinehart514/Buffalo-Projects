/**
 * Unified Design System - Single Import Point
 * Buffalo Projects Design System
 *
 * Import everything from here for consistency
 * Example: import { Button, Card, StatCard } from "@/components/unified"
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CORE UI COMPONENTS - Enhanced shadcn primitives
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export { Button } from "../ui-next";
export { Input, Textarea } from "../ui-next";
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "../ui-next";
export { Badge, Dot } from "../ui-next";
export { Label } from "../ui/label";
export { FeatureCard } from "../ui/card";
export { Progress } from "../ui/progress";
export { Switch } from "../ui/switch";

// Dialog exports
export {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";

// Alert exports
export { Alert, AlertDescription, AlertTitle } from "../ui/alert";

// Select exports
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

// DropdownMenu exports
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

// Avatar exports
export { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";

// Tabs exports
export { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

// Sheet exports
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

// ScrollArea exports
export { ScrollArea, ScrollBar } from "../ui/scroll-area";

// Separator export
export { Separator } from "../ui/separator";

// Toaster export (Sonner)
export { Toaster } from "../ui/sonner";

// TextHoverEffect export
export { TextHoverEffect } from "../ui/text-hover-effect";

// Skeleton and other utilities
export { Skeleton } from "../ui/Skeleton";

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

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DESIGN SYSTEM V2 - "Effortless Premium" components
// New animated components with framer-motion
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// V2 Button with motion
export { Button as DSButton } from "../../design-system/components/Button";

// V2 Card with motion
export {
  Card as DSCard,
  CardHeader as DSCardHeader,
  CardTitle as DSCardTitle,
  CardDescription as DSCardDescription,
  CardContent as DSCardContent,
  CardFooter as DSCardFooter,
} from "../../design-system/components/Card";

// V2 Input components
export {
  Input as DSInput,
  Textarea as DSTextarea,
  Label as DSLabel,
  FormField as DSFormField,
} from "../../design-system/components/Input";

// V2 Modal with motion
export {
  Modal as DSModal,
  ModalHeader as DSModalHeader,
  ModalContent as DSModalContent,
  ModalFooter as DSModalFooter,
} from "../../design-system/components/Modal";

// V2 ProjectCard with motion
export {
  ProjectCard as DSProjectCard,
  ProjectCardSkeleton as DSProjectCardSkeleton,
  CreateProjectCard as DSCreateProjectCard,
} from "../../design-system/components/ProjectCard";

// V2 Badge components
export {
  Badge as DSBadge,
  BadgeGroup as DSBadgeGroup,
  StatusBadge as DSStatusBadge,
  TagBadge as DSTagBadge,
} from "../../design-system/components/Badge";

// V2 Avatar components
export {
  Avatar as DSAvatar,
  AvatarGroup as DSAvatarGroup,
  AvatarWithName as DSAvatarWithName,
} from "../../design-system/components/Avatar";

// V2 Tooltip components
export {
  Tooltip as DSTooltip,
  InfoTooltip as DSInfoTooltip,
  TooltipTitle as DSTooltipTitle,
  TooltipDescription as DSTooltipDescription,
  ShortcutTooltip as DSShortcutTooltip,
} from "../../design-system/components/Tooltip";

// V2 Layouts
export {
  DashboardLayout as DSLayout,
  PageHeader as DSPageHeader,
  ContentGrid as DSContentGrid,
  ProjectGrid as DSProjectGrid,
  Section as DSSection,
  SidebarCard as DSSidebarCard,
} from "../../design-system/layouts";

// V2 Patterns - Empty States
export {
  EmptyState as DSEmptyState,
  NoProjectsEmptyState as DSNoProjectsEmptyState,
  NoResultsEmptyState as DSNoResultsEmptyState,
} from "../../design-system/patterns";

// V2 Patterns - Loading States
export {
  Skeleton as DSSkeleton,
  SkeletonShimmer as DSSkeletonShimmer,
  Spinner as DSSpinner,
  PageLoading as DSPageLoading,
  DashboardSkeleton as DSDashboardSkeleton,
  CardSkeleton as DSCardSkeleton,
} from "../../design-system/patterns";

// V2 Patterns - Success States
export {
  SuccessState as DSSuccessState,
  PublishSuccess as DSPublishSuccess,
} from "../../design-system/patterns";

// V2 Tokens
export {
  colors as DSColors,
  spacing as DSSpacing,
  radius as DSRadius,
  durationSeconds as DSDuration,
  easing as DSEasing,
} from "../../design-system/tokens";

// V2 Dropdown components
export {
  Dropdown as DSDropdown,
  Select as DSSelect,
  ActionMenu as DSActionMenu,
} from "../../design-system/components/Dropdown";

// V2 Tabs components
export {
  Tabs as DSTabs,
  TabPanel as DSTabPanel,
  SimpleTabs as DSSimpleTabs,
} from "../../design-system/components/Tabs";

// V2 Toast components
export {
  ToastProvider as DSToastProvider,
  useToast as useDSToast,
  toast as dsToast,
} from "../../design-system/components/Toast";

// V2 Progress components
export {
  ProgressBar as DSProgressBar,
  CircularProgress as DSCircularProgress,
  StepProgress as DSStepProgress,
  ProgressRing as DSProgressRing,
} from "../../design-system/components/Progress";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DESIGN SYSTEM V2 TYPES
// Export types for full TypeScript support
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type {
  ButtonProps as DSButtonProps,
  ButtonVariant as DSButtonVariant,
  ButtonSize as DSButtonSize,
} from "../../design-system/components/Button";

export type {
  CardProps as DSCardProps,
  CardVariant as DSCardVariant,
  CardPadding as DSCardPadding,
} from "../../design-system/components/Card";

export type {
  BadgeProps as DSBadgeProps,
  BadgeVariant as DSBadgeVariant,
  BadgeSize as DSBadgeSize,
} from "../../design-system/components/Badge";

export type {
  AvatarProps as DSAvatarProps,
  AvatarSize as DSAvatarSize,
} from "../../design-system/components/Avatar";

export type {
  TooltipProps as DSTooltipProps,
  TooltipPosition as DSTooltipPosition,
} from "../../design-system/components/Tooltip";

export type {
  DropdownOption as DSDropdownOption,
  DropdownProps as DSDropdownProps,
  SelectProps as DSSelectProps,
  MenuAction as DSMenuAction,
  ActionMenuProps as DSActionMenuProps,
} from "../../design-system/components/Dropdown";

export type {
  Tab as DSTab,
  TabsProps as DSTabsProps,
  TabsVariant as DSTabsVariant,
  TabsSize as DSTabsSize,
} from "../../design-system/components/Tabs";

export type {
  Toast as DSToastType,
  ToastOptions as DSToastOptions,
  ToastType as DSToastVariant,
} from "../../design-system/components/Toast";

export type {
  ProgressBarProps as DSProgressBarProps,
  CircularProgressProps as DSCircularProgressProps,
  StepProgressProps as DSStepProgressProps,
  ProgressVariant as DSProgressVariant,
  Step as DSStep,
} from "../../design-system/components/Progress";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LEGACY SUPPORT - Keep for gradual migration
// These will be removed in future versions
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Export old Button for components that still need asChild support
export { Button as LegacyButton } from "../ui/button";
