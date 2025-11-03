import { cva, type VariantProps } from "class-variance-authority";

/**
 * Shared CTA hierarchy for Buffalo Projects.
 * Mirrors TODO Task 13a guidance so primary/secondary/tertiary CTAs
 * stay consistent across the app.
 */
export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "rounded-full font-semibold tracking-[0.01em]",
    "transition-all duration-200 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060a]",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        primary: [
          "bg-primary text-primary-foreground shadow-[0_18px_40px_-18px_rgba(31,95,255,0.55)]",
          "hover:bg-primary/90 hover:shadow-[0_22px_45px_-18px_rgba(31,95,255,0.65)]",
          "active:scale-[0.99]",
        ].join(" "),
        secondary: [
          "border border-white/15 bg-white/5 text-foreground shadow-[0_18px_40px_-18px_rgba(16,24,40,0.35)]",
          "hover:border-white/25 hover:bg-white/10",
          "active:scale-[0.99]",
        ].join(" "),
        tertiary: [
          "bg-transparent text-[#93c5fd]",
          "hover:text-[#bfdbfe] hover:underline underline-offset-4",
          "active:text-[#dbeafe]",
        ].join(" "),
        outline: [
          "border border-white/15 bg-transparent text-foreground",
          "hover:border-white/25 hover:bg-white/10",
        ].join(" "),
        ghost: [
          "bg-transparent text-muted-foreground",
          "hover:bg-white/5 hover:text-foreground",
        ].join(" "),
        subtle: [
          "bg-white/10 text-foreground",
          "hover:bg-white/20",
        ].join(" "),
        destructive: [
          "bg-destructive text-destructive-foreground shadow-[0_18px_40px_-18px_rgba(239,68,68,0.45)]",
          "hover:bg-destructive/90",
        ].join(" "),
        muted: [
          "bg-muted text-muted-foreground",
          "hover:bg-muted/80",
        ].join(" "),
        link: "bg-transparent p-0 text-primary underline underline-offset-4 hover:text-primary/80",
        default: [
          "bg-primary text-primary-foreground shadow-[0_18px_40px_-18px_rgba(31,95,255,0.55)]",
          "hover:bg-primary/90 hover:shadow-[0_22px_45px_-18px_rgba(31,95,255,0.65)]",
          "active:scale-[0.99]",
        ].join(" "),
      },
      size: {
        xs: "h-8 px-3 text-xs",
        sm: "h-9 px-4 text-xs uppercase tracking-[0.2em]",
        md: "h-11 px-5 text-sm",
        lg: "h-12 px-6 text-base",
        xl: "h-14 px-8 text-lg",
        icon: "h-10 w-10",
        "icon-sm": "h-9 w-9",
        "icon-lg": "h-12 w-12",
        default: "h-11 px-5 text-sm",
      },
      block: {
        true: "w-full",
        false: "",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
      block: false,
    },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;
