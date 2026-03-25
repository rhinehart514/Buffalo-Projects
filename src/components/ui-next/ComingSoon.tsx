import { IconClock } from "@tabler/icons-react";

interface ComingSoonProps {
  label: string;
  className?: string;
}

export function ComingSoon({ label, className = "" }: ComingSoonProps) {
  return (
    <div
      className={`flex items-center gap-2 text-muted-foreground/50 ${className}`}
    >
      <IconClock size={14} />
      <span className="text-xs">{label}</span>
    </div>
  );
}
