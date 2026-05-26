import { BUFFALO_BRAND } from "@/tokens/brand";

const PROMPT = "buffalo-projects:~$";

export function ComingSoon() {
  return (
    <div
      className="flex min-h-screen w-full items-center justify-center px-6 py-16"
      style={{ backgroundColor: BUFFALO_BRAND.surface.primary }}
    >
      <section
        aria-label="Buffalo Projects status"
        className="w-full max-w-xl rounded-xl border p-8 font-mono text-sm leading-relaxed sm:text-base"
        style={{
          backgroundColor: BUFFALO_BRAND.surface.secondary,
          borderColor: BUFFALO_BRAND.border.default,
          color: BUFFALO_BRAND.text.primary,
        }}
      >
        <div className="flex items-center gap-2">
          <span style={{ color: BUFFALO_BRAND.text.tertiary }}>{PROMPT}</span>
          <span>status</span>
        </div>
        <div className="mt-3 flex gap-2">
          <span style={{ color: BUFFALO_BRAND.text.tertiary }}>&gt;</span>
          <span>jacob is workin</span>
        </div>
        <div className="flex gap-2">
          <span style={{ color: BUFFALO_BRAND.text.tertiary }}>&gt;</span>
          <span>comin soon &mdash; 5/27</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span style={{ color: BUFFALO_BRAND.text.tertiary }}>{PROMPT}</span>
          <span
            aria-hidden
            className="coming-soon-cursor inline-block h-[1em] w-[0.55em] align-middle"
            style={{ backgroundColor: BUFFALO_BRAND.text.primary }}
          />
          <span className="sr-only">awaiting input</span>
        </div>
      </section>
      <style>{`
        @keyframes coming-soon-blink {
          0%, 49% { opacity: 1; }
          50%, 100% { opacity: 0; }
        }
        .coming-soon-cursor {
          animation: coming-soon-blink 1s steps(1, end) infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .coming-soon-cursor { animation: none; }
        }
      `}</style>
    </div>
  );
}
