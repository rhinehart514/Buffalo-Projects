import { Card, CardMeta } from "@/components/ui-next";

interface Props {
  metricLabel: string;
  metricValue: string;
}

export function ProjectMetricCard({ metricLabel, metricValue }: Props) {
  return (
    <Card padding="lg">
      <CardMeta>Outcome metric</CardMeta>
      <p className="text-3xl font-bold text-foreground">{metricValue}</p>
      <CardMeta className="mt-1 text-[10px] tracking-wider">
        {metricLabel}
      </CardMeta>
    </Card>
  );
}
