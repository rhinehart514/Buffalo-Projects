import { type ReactNode } from "react";

interface StatCardProps {
  value: string | number;
  label: string;
  trend?: ReactNode;
  className?: string;
}

export function StatCard({
  value,
  label,
  trend,
  className = "",
}: StatCardProps) {
  return (
    <div className={`rounded-xl border border-border bg-card p-5 ${className}`}>
      <div className="flex items-baseline gap-2">
        <p className="text-2xl font-bold text-foreground">{value}</p>
        {trend && (
          <span className="text-xs text-muted-foreground">{trend}</span>
        )}
      </div>
      <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
    </div>
  );
}
