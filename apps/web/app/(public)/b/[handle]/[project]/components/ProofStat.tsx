export function ProofStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-overlay border border-white/[0.07] bg-white/[0.035] px-4 py-3">
      <p className="text-[24px] font-semibold leading-none text-foreground">
        {value}
      </p>
      <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-pen-text-tertiary">
        {label}
      </p>
    </div>
  );
}
