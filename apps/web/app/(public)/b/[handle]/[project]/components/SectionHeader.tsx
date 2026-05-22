import { Badge } from "@/components/ui-next";

export function SectionHeader({
  label,
  title,
  detail,
  count,
}: {
  label: string;
  title: string;
  detail?: string;
  count?: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
          {label}
        </p>
        <h2 className="mt-2 text-[22px] font-semibold text-foreground">
          {title}
        </h2>
        {detail ? (
          <p className="mt-2 max-w-[640px] text-[13px] leading-5 text-foreground-secondary">
            {detail}
          </p>
        ) : null}
      </div>
      {count ? (
        <Badge variant="secondary" appearance="light">
          {count}
        </Badge>
      ) : null}
    </div>
  );
}
