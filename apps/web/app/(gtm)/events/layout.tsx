import type { ReactNode } from "react";

export default function EventsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dark min-h-screen bg-black text-foreground">{children}</div>
  );
}
