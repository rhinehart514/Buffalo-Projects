import { type ReactNode } from "react";

interface SectionProps {
  children: ReactNode;
  className?: string;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl";
  padding?: "none" | "sm" | "md" | "lg";
}

const maxWidthMap = {
  sm: "max-w-lg",
  md: "max-w-2xl",
  lg: "max-w-4xl",
  xl: "max-w-5xl",
  "2xl": "max-w-6xl",
};

const paddingMap = {
  none: "",
  sm: "py-8 md:py-12",
  md: "py-12 md:py-16",
  lg: "py-16 md:py-24",
};

export function Section({
  children,
  className = "",
  maxWidth = "2xl",
  padding = "md",
}: SectionProps) {
  return (
    <section
      className={`mx-auto w-full px-6 md:px-8 ${maxWidthMap[maxWidth]} ${paddingMap[padding]} ${className}`}
    >
      {children}
    </section>
  );
}
