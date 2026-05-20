interface Props {
  metricLabel: string;
  metricValue: string;
}

export function ProjectMetricCard({ metricLabel, metricValue }: Props) {
  return (
    <div className="rounded-3xl border border-glass-border bg-background p-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-pen-text-tertiary">
        Outcome metric
      </p>
      <p className="text-3xl font-bold text-foreground">{metricValue}</p>
      <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
        {metricLabel}
      </p>
    </div>
  );
}
