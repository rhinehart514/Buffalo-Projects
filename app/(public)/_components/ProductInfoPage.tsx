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
}: {
  eyebrow: string;
  title: string;
  body: string;
  primaryCta?: { href: string; label: string };
  secondaryCta?: { href: string; label: string };
  blocks: InfoBlock[];
  children?: ReactNode;
}) {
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
        <section className="max-w-[760px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C6078]">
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
        </section>

        <section className="mt-14 grid gap-4 md:grid-cols-3">
          {blocks.map((block) => (
            <div
              key={block.title}
              className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-5 backdrop-blur-[56px]"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5C6078]">
                {block.label}
              </p>
              <h2 className="mt-3 text-[16px] font-semibold text-[#EAEDF3]">
                {block.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#8B8FA5]">
                {block.body}
              </p>
            </div>
          ))}
        </section>

        {children}
      </div>
    </div>
  );
}
