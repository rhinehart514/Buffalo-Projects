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
      <div className="bp-system min-h-dvh bg-canvas p-6 text-ink sm:p-6">
        {children}
      </div>
    </MotionProvider>
  );
}
