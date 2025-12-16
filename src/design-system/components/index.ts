/**
 * Design System v2 - Component Exports
 * "Effortless Premium"
 */

// Button
export { Button } from "./Button";
export type { ButtonProps, ButtonVariant, ButtonSize } from "./Button";

// Card
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "./Card";
export type {
  CardProps,
  CardPadding,
  CardHeaderProps,
  CardTitleProps,
  CardDescriptionProps,
  CardContentProps,
  CardFooterProps,
} from "./Card";

// Input
export { Input, Textarea, Label, FormField } from "./Input";
export type {
  InputProps,
  TextareaProps,
  LabelProps,
  FormFieldProps,
} from "./Input";

// Modal
export { Modal, ModalHeader, ModalContent, ModalFooter } from "./Modal";
export type {
  ModalProps,
  ModalHeaderProps,
  ModalContentProps,
  ModalFooterProps,
} from "./Modal";

// ProjectCard
export {
  ProjectCard,
  ProjectCardSkeleton,
  CreateProjectCard,
} from "./ProjectCard";
export type {
  ProjectCardProps,
  ProjectStatus as ProjectCardStatus,
  CreateProjectCardProps,
} from "./ProjectCard";

// Badge
export {
  Badge,
  BadgeGroup,
  StatusBadge,
  TagBadge,
} from "./Badge";
export type {
  BadgeProps,
  BadgeGroupProps,
  BadgeVariant,
  BadgeSize,
  StatusBadgeProps,
  TagBadgeProps,
  ProjectStatus,
} from "./Badge";

// Avatar
export {
  Avatar,
  AvatarGroup,
  AvatarWithName,
} from "./Avatar";
export type {
  AvatarProps,
  AvatarGroupProps,
  AvatarWithNameProps,
  AvatarSize,
} from "./Avatar";

// Tooltip
export {
  Tooltip,
  InfoTooltip,
  TooltipTitle,
  TooltipDescription,
  ShortcutTooltip,
} from "./Tooltip";
export type {
  TooltipProps,
  TooltipPosition,
  TooltipAlign,
  InfoTooltipProps,
  TooltipTitleProps,
  TooltipDescriptionProps,
  ShortcutTooltipProps,
} from "./Tooltip";

// Dropdown
export {
  Dropdown,
  Select,
  ActionMenu,
  useDropdown,
} from "./Dropdown";
export type {
  DropdownOption,
  DropdownProps,
  SelectProps,
  MenuAction,
  ActionMenuProps,
} from "./Dropdown";

// Tabs
export {
  Tabs,
  TabPanel,
  SimpleTabs,
  useTabs,
} from "./Tabs";
export type {
  Tab,
  TabsProps,
  TabsVariant,
  TabsSize,
  TabPanelProps,
  SimpleTabsProps,
} from "./Tabs";

// Toast
export {
  ToastProvider,
  useToast,
  toast,
  setGlobalToastHandler,
} from "./Toast";
export type {
  Toast,
  ToastOptions,
  ToastType,
  ToastPosition,
  ToastProviderProps,
} from "./Toast";

// Progress
export {
  ProgressBar,
  CircularProgress,
  StepProgress,
  ProgressRing,
} from "./Progress";
export type {
  ProgressBarProps,
  ProgressVariant,
  ProgressSize,
  CircularProgressProps,
  Step,
  StepProgressProps,
  ProgressRingProps,
} from "./Progress";
