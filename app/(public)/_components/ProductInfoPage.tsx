import Link from "next/link";
import type { ReactNode } from "react";

type InfoBlock = {
  label: string;
  title: string;
  body: string;
};

export function ProductInfoPage({
  eyebrow,
  title,
  body,
  primaryCta,
  secondaryCta,
  blocks,
  children,
  variant = "system",
}: {
  eyebrow: string;
  title: string;
  body: string;
  primaryCta?: { href: string; label: string };
  secondaryCta?: { href: string; label: string };
  blocks: InfoBlock[];
  children?: ReactNode;
  variant?: "system" | "program" | "example";
}) {
  const isProgram = variant === "program";
  const isExample = variant === "example";

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[720px] -translate-x-1/2 rounded-full opacity-40"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.13) 0%, transparent 68%)",
        }}
      />

      <div className="relative mx-auto max-w-[1120px] px-5 pb-24 pt-24 sm:px-8 md:pt-32">
        <section
          className={
            isExample
              ? "grid gap-10 lg:grid-cols-[minmax(0,650px)_minmax(300px,1fr)] lg:items-end"
              : "max-w-[760px]"
          }
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8B8FA5]">
              {eyebrow}
            </p>
            <h1 className="mt-4 text-[42px] font-bold leading-[1.05] text-[#EAEDF3] sm:text-[56px]">
              {title}
            </h1>
            <p className="mt-5 max-w-[640px] text-base leading-7 text-[#8B8FA5]">
              {body}
            </p>
            {(primaryCta || secondaryCta) && (
              <div className="mt-8 flex flex-wrap gap-3">
                {primaryCta && (
                  <Link
                    href={primaryCta.href}
                    className="inline-flex h-10 items-center rounded-[12px] bg-[#EAEDF3] px-5 text-[13px] font-semibold text-[#0A0D14] transition-colors hover:bg-white"
                  >
                    {primaryCta.label}
                  </Link>
                )}
                {secondaryCta && (
                  <Link
                    href={secondaryCta.href}
                    className="inline-flex h-10 items-center rounded-[12px] px-5 text-[13px] font-medium text-[#8B8FA5] transition-colors hover:bg-[#FFFFFF08] hover:text-[#EAEDF3]"
                  >
                    {secondaryCta.label}
                  </Link>
                )}
              </div>
            )}
          </div>

          {isExample && (
            <div className="rounded-[24px] border border-[#FFFFFF12] bg-[#FFFFFF06] p-4 shadow-[0_24px_80px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-[56px]">
              <div className="rounded-[18px] border border-[#FFFFFF10] bg-[#07090D] p-4">
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-[#8B8FA5]">
                  <span className="h-2 w-2 rounded-full bg-[#3B82F6]" />
                  Live proof page
                </div>
                <div className="mt-5 flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] border border-[#FFFFFF12] bg-[#FFFFFF08] text-[18px] font-semibold text-[#EAEDF3]">
                    J
                  </div>
                  <div>
                    <p className="text-[22px] font-semibold leading-tight text-[#EAEDF3]">
                      jacob rhinehart
                    </p>
                    <p className="mt-1 text-[13px] leading-5 text-[#8B8FA5]">
                      Artifacts, signals, and witnesses in one inspectable
                      record.
                    </p>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                  {["Artifacts", "Signals", "Witnesses"].map((label) => (
                    <div
                      key={label}
                      className="rounded-[14px] border border-[#FFFFFF0D] bg-[#FFFFFF05] px-2 py-3"
                    >
                      <p className="text-[18px] font-semibold text-[#EAEDF3]">
                        -
                      </p>
                      <p className="mt-1 text-[10px] text-[#8B8FA5]">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        <section
          className={
            isProgram
              ? "mt-14 grid gap-3"
              : isExample
                ? "mt-14 grid gap-4 md:grid-cols-[1.15fr_1fr_1fr]"
                : "mt-14 grid gap-4 md:grid-cols-3"
          }
        >
          {blocks.map((block) => (
            <div
              key={block.title}
              className={
                isProgram
                  ? "grid gap-4 rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-5 backdrop-blur-[56px] sm:grid-cols-[128px_1fr]"
                  : "rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-5 backdrop-blur-[56px]"
              }
            >
              <p
                className={
                  isProgram
                    ? "text-[12px] font-semibold uppercase tracking-[0.14em] text-[#8B8FA5]"
                    : "text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8B8FA5]"
                }
              >
                {block.label}
              </p>
              <div>
                <h2 className="text-[16px] font-semibold text-[#EAEDF3]">
                  {block.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#8B8FA5]">
                  {block.body}
                </p>
              </div>
            </div>
          ))}
        </section>

        {children}
      </div>
    </div>
  );
}
