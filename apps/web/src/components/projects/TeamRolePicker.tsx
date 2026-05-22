"use client";

import { m, AnimatePresence } from "framer-motion";
import {
  Briefcase,
  Code,
  Ellipsis,
  Palette,
  type LucideIcon,
} from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type { ProjectRole } from "@/types/accelerator";

interface RoleOption {
  value: ProjectRole;
  label: string;
  description: string;
  icon: LucideIcon;
}

const ROLES: RoleOption[] = [
  {
    value: "developer",
    label: "Developer",
    description: "Build the product",
    icon: Code,
  },
  {
    value: "designer",
    label: "Designer",
    description: "Shape the experience",
    icon: Palette,
  },
  {
    value: "business",
    label: "Business",
    description: "Drive growth and strategy",
    icon: Briefcase,
  },
  {
    value: "other",
    label: "Other",
    description: "Something else",
    icon: Ellipsis,
  },
];

interface TeamRolePickerProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  selectedRoles: ProjectRole[];
  onChange: (roles: ProjectRole[]) => void;
  disabled?: boolean;
}

export function TeamRolePicker({
  selectedRoles,
  onChange,
  disabled = false,
  className,
  ...props
}: TeamRolePickerProps) {
  const toggleRole = (role: ProjectRole) => {
    if (disabled) {
      return;
    }
    if (selectedRoles.includes(role)) {
      onChange(selectedRoles.filter((r) => r !== role));
    } else {
      onChange([...selectedRoles, role]);
    }
  };

  return (
    <div className={cn("flex flex-col gap-3", className)} {...props}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {ROLES.map((role) => {
          const isSelected = selectedRoles.includes(role.value);
          return (
            <m.button
              key={role.value}
              type="button"
              onClick={() => toggleRole(role.value)}
              disabled={disabled}
              className={cn(
                "relative flex flex-col items-center gap-2 rounded-card p-4",
                "border transition-[background-color,border-color,box-shadow,transform] duration-150",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                isSelected
                  ? "border-border-hover bg-muted"
                  : "border-border bg-muted/45 hover:border-border-hover hover:bg-muted",
                disabled && "cursor-not-allowed opacity-50",
              )}
              whileHover={!disabled ? { scale: 1.02 } : undefined}
              whileTap={!disabled ? { scale: 0.98 } : undefined}
              transition={ANIMATIONS.transition.micro}
            >
              <role.icon
                size={24}
                strokeWidth={1.5}
                className={cn(
                  "transition-colors",
                  isSelected ? "text-foreground" : "text-foreground-secondary",
                )}
              />
              <div className="text-center">
                <p
                  className={cn(
                    "text-sm font-medium",
                    isSelected
                      ? "text-foreground"
                      : "text-foreground-secondary",
                  )}
                >
                  {role.label}
                </p>
                <p className="text-[11px] text-foreground-secondary/70">
                  {role.description}
                </p>
              </div>
              <AnimatePresence>
                {isSelected && (
                  <m.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-foreground"
                  >
                    <svg
                      width="10"
                      height="8"
                      viewBox="0 0 10 8"
                      fill="none"
                      className="text-background"
                    >
                      <path
                        d="M1 4L3.5 6.5L9 1"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </m.div>
                )}
              </AnimatePresence>
            </m.button>
          );
        })}
      </div>
    </div>
  );
}

export { ROLES };
