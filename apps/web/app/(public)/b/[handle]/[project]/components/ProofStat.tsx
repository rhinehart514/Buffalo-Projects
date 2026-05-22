import { Card } from "@/components/ui-next";

export function ProofStat({ value, label }: { value: string; label: string }) {
  return (
    <Card variant="panel" radius="md" padding="sm" className="px-4 py-3">
      <p className="text-[24px] font-semibold leading-none text-foreground">
        {value}
      </p>
      <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-foreground-secondary">
        {label}
      </p>
    </Card>
  );
}
