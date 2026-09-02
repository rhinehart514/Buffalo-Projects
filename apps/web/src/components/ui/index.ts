/**
 * Shared UI used by the current product surface.
 *
 * Keep this boundary intentionally small: implementation-only helpers and
 * primitives without a live product caller stay out of the barrel.
 */

// Controls and inputs
export { Alert, type AlertProps } from "./Alert";
export { Button } from "./Button";
export { Checkbox, type CheckboxProps } from "./Checkbox";
export { Input } from "./Input";
export { Select } from "./Select";
export { Switch } from "./Switch";
export { Textarea } from "./Textarea";

// Surfaces and layout
export { Bento, BentoTile } from "./Bento";
export {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
} from "./Card";
export { ChoiceCard, type ChoiceCardProps } from "./ChoiceCard";
export { Display, type DisplayProps } from "./Display";
export { MaterialLayer, type MaterialLayerProps } from "./MaterialLayer";
export {
  ProofLedgerCard,
  type ProofLedgerCardProps,
  type ProofLedgerGroup,
  type ProofLedgerRow,
} from "./ProofLedgerCard";
export {
  RecordCard,
  type RecordCardMode,
  type RecordCardProps,
  type RecordCardStatus,
  type RecordCardVariant,
  type RecordEvidenceEntry,
  type RecordEvidenceKind,
  type RecordProvenance,
} from "./RecordCard";
export { StatCard, type StatCardProps } from "./StatCard";
export { PageHeader, PageShell, Surface } from "./Surface";

// Status and filters
export { Badge } from "./Badge";
export { Chip, TagChip } from "./Chip";
export { Filter } from "./Filter";
export { StatusGlyph } from "./StatusBadge";

// Dialogs and menus
export { ConfirmDialog, Dialog } from "./Dialog";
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
