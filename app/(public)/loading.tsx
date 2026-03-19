export default function PublicRoutesLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/[0.06] border-t-blue-400" />
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-white/30">
          Loading
        </p>
      </div>
    </div>
  );
}
