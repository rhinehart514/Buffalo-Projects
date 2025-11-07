import { cva, type VariantProps } from "class-variance-authority";

/**
 * Vercel/OpenAI-inspired button system
 * Clean, minimal, precise interactions
 */
export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "font-medium tracking-[-0.01em]",
    "transition-all duration-200",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
    "relative",
  ].join(" "),
  {
    variants: {
      variant: {
        // Primary - Vercel's signature blue
        primary: [
          "bg-primary text-primary-foreground",
          "hover:bg-primary-hover hover:shadow-[0_4px_12px_rgba(0,123,255,0.3)]",
          "active:opacity-90",
        ].join(" "),

        // Secondary - Subtle borders like Vercel
        secondary: [
          "border border-white/[0.12] bg-transparent text-foreground",
          "hover:bg-white/[0.05] hover:border-white/[0.16] hover:shadow-[0_2px_8px_rgba(255,255,255,0.08)]",
        ].join(" "),

        // Outline - Clean and minimal
        outline: [
          "border border-white/[0.12] bg-transparent text-foreground",
          "hover:bg-white/[0.05]",
        ].join(" "),

        // Ghost - Invisible until hover
        ghost: [
          "bg-transparent text-muted-foreground",
          "hover:bg-white/[0.05] hover:text-foreground",
        ].join(" "),

        // Link - Text-only interaction
        link: [
          "bg-transparent p-0 text-primary underline-offset-4",
          "hover:underline",
        ].join(" "),

        // Destructive - Error actions
        destructive: [
          "bg-destructive text-destructive-foreground",
          "hover:opacity-90",
        ].join(" "),

        // Success - Positive actions (OpenAI green)
        success: [
          "bg-accent text-accent-foreground",
          "hover:opacity-90",
        ].join(" "),

        // Tertiary - Extra subtle action
        tertiary: [
          "bg-transparent text-muted-foreground",
          "hover:bg-white/[0.04] hover:text-foreground",
          "border border-transparent",
        ].join(" "),

        // Default
        default: [
          "bg-primary text-primary-foreground",
          "hover:bg-primary-hover",
        ].join(" "),
      },

      size: {
        xs: "h-7 px-2.5 text-xs rounded-md",
        sm: "h-8 px-3 text-sm rounded-md",
        md: "h-9 px-4 text-sm rounded-md",
        lg: "h-10 px-5 text-base rounded-lg",
        xl: "h-12 px-6 text-base rounded-lg",
        icon: "h-9 w-9 rounded-md",
        "icon-sm": "h-8 w-8 rounded-md",
        "icon-lg": "h-10 w-10 rounded-lg",
        default: "h-9 px-4 text-sm rounded-md",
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
