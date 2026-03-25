interface SectionHeaderProps {
  label: string;
  className?: string;
}

export function SectionHeader({ label, className = "" }: SectionHeaderProps) {
  return (
    <p
      className={`text-[10px] font-mono uppercase tracking-widest text-muted-foreground ${className}`}
    >
      {label}
    </p>
  );
}
