import "@/styles/globals.css";
import type { ReactNode } from "react";

export default function Decorator({ children }: { children: ReactNode }) {
  return (
    <div className="dark bg-background text-foreground min-h-screen p-4 font-sans">
      {children}
    </div>
  );
}
