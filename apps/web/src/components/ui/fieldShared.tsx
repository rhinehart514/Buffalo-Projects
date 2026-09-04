import { cn } from "@/lib/utils";

export const fieldBase = cn(
  "w-full rounded-input border border-input bg-[var(--bp-surface-raised)] text-base text-foreground sm:text-[0.9375rem]",
  "placeholder:text-foreground-secondary/75",
  "transition-[background-color,border-color,box-shadow] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] motion-reduce:transition-none",
  "hover:border-border-hover hover:bg-[var(--bp-surface)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-input",
  "shadow-[inset_0_1px_2px_var(--bp-border-soft)]",
  "read-only:bg-[var(--bp-field-secondary)]",
  "focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
  "aria-invalid:border-destructive/60 aria-invalid:hover:border-destructive/75 aria-invalid:focus-visible:border-destructive aria-invalid:focus-visible:ring-destructive/35",
  "data-[invalid]:border-destructive/60 data-[invalid]:hover:border-destructive/75 data-[invalid]:focus-visible:border-destructive data-[invalid]:focus-visible:ring-destructive/35",
);

export const fieldLabel =
  "mb-2 block text-[0.8125rem] font-medium leading-5 text-foreground";

export const fieldDescription =
  "mt-1.5 text-xs leading-5 text-foreground-secondary";
