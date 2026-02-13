"use client";

interface PublicErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function PublicError({
  error: _error,
  reset,
}: PublicErrorProps) {
  return (
    <div className="flex min-h-screen items-center px-6 md:px-12 lg:px-20">
      <div className="max-w-lg">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
          Error
        </p>
        <h1 className="mt-4 text-3xl md:text-4xl font-bold tracking-tight text-white">
          Something went wrong.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-white/35">
          We couldn&rsquo;t load this page. Please refresh or try again later.
        </p>
        <button
          onClick={reset}
          className="mt-8 bg-blue-500 text-white px-6 py-2.5 rounded-full text-sm font-medium hover:brightness-110 transition-all"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
