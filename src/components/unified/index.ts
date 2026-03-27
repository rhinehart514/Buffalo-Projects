/**
 * Unified Design System - Single Import Point
 * Import from here: import { Button, Card } from "@/components/unified"
 */

// Navigation
export { AdaptiveNav } from "./AdaptiveNav";
export { PublicNav } from "./PublicNav";

// Core UI (enhanced shadcn)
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

export {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";

export { Alert, AlertDescription, AlertTitle } from "../ui/alert";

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

export { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
export { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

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

export { ScrollArea, ScrollBar } from "../ui/scroll-area";
export { Separator } from "../ui/separator";
export { Toaster } from "../ui/sonner";
export { TextHoverEffect } from "../ui/text-hover-effect";
export { Skeleton } from "../ui/Skeleton";

// Tokens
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

export {
  CANVAS_BLOCK,
  PIVOT,
  WORKSPACE_SURFACE,
  STAGE_COLORS,
} from "../../tokens/semantic/components";
