import type { ReactNode } from "react";

import { MotionProvider } from "@/components/motion/MotionProvider";

interface DesignSystemDecoratorProps {
  children: ReactNode;
}

export default function DesignSystemDecorator({
  children,
}: DesignSystemDecoratorProps) {
  return (
    <MotionProvider>
      <div className="bp-system min-h-screen bg-[var(--bp-field)] p-6 text-[var(--bp-text)] sm:p-6">
        {children}
      </div>
    </MotionProvider>
  );
}
