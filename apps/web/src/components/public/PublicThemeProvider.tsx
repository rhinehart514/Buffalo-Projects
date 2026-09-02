import type { ReactNode } from "react";

/** Public reading and discovery use the shared warm field. */
export function PublicThemeProvider({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-public-theme="light"
      className={`landing-light${className ? ` ${className}` : ""}`}
    >
      {children}
    </div>
  );
}
