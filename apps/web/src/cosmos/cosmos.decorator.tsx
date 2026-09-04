import type { ReactNode } from "react";

interface DesignSystemDecoratorProps {
  children: ReactNode;
}

export default function DesignSystemDecorator({
  children,
}: DesignSystemDecoratorProps) {
  return (
    <div className="bp-system min-h-screen bg-[var(--bp-field)] p-5 text-[var(--bp-text)] sm:p-8">
      {children}
    </div>
  );
}
