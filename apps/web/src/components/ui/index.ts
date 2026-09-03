/**
 * Shared UI used by the current product surface.
 *
 * Keep this boundary intentionally small: implementation-only helpers and
 * primitives without a live product caller stay out of the barrel.
 */

// Controls and inputs
export { Alert, type AlertProps } from "./Alert";
export { Button, ButtonLink } from "./Button";
export { Checkbox, type CheckboxProps } from "./Checkbox";
export {
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
  type FieldControlProps,
  type FieldDescriptionProps,
  type FieldErrorProps,
  type FieldLabelProps,
  type FieldRootProps,
} from "./Field";
export { Input, type InputProps } from "./Input";
export { Select } from "./Select";
export { Switch } from "./Switch";
export { Textarea } from "./Textarea";

// Surfaces and layout
export {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
} from "./Card";
export { Display, type DisplayProps } from "./Display";
export { MaterialLayer, type MaterialLayerProps } from "./MaterialLayer";
export { PageHeader, PageShell, Surface } from "./Surface";

// Status and filters
export { Badge } from "./Badge";
export {
  RemovableTag,
  Tag,
  ToggleChip,
  tagVariants,
  type RemovableTagProps,
  type TagProps,
  type ToggleChipProps,
} from "./Chip";
export {
  CheckboxChoiceCard,
  RadioChoiceCard,
  RadioChoiceGroup,
  type CheckboxChoiceCardProps,
  type RadioChoiceCardProps,
  type RadioChoiceGroupProps,
} from "./ChoiceCard";
export {
  FilterToggle,
  FilterToggleGroup,
  filterToggleVariants,
  type FilterToggleGroupProps,
  type FilterToggleProps,
} from "./Filter";
export { StatusGlyph } from "./StatusBadge";

// Dialogs and menus
export { ConfirmDialog, Dialog } from "./Dialog";
export { Popover } from "./Popover";
export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./DropdownMenu";

// Loading and notifications
export { EmptyState } from "./EmptyState";
export { Skeleton } from "./Skeleton";
export { Toaster } from "./Toaster";
