import { Button } from "@/components/ui/Button";
import { ArrowRight, Plus } from "@/icons";

function ContinuationButtonStudy() {
  return (
    <main className="mx-auto grid max-w-3xl gap-8 py-6">
      <header className="max-w-2xl">
        <p className="eyebrow-strong">Selected button direction</p>
        <h1 className="mt-4 text-page font-medium leading-tight tracking-display sm:text-hero">
          Continuation
        </h1>
        <p className="mt-4 text-body leading-body text-ink-2">
          The Buffalo-blue capsule marks the clearest next move. It belongs at
          prepare, confirm, and move-forward moments—not on every utility
          action.
        </p>
      </header>

      <section className="grid gap-6 rounded-control bg-card p-6 shadow-float sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="continuation" className="px-6 font-medium">
            Move this forward <ArrowRight aria-hidden />
          </Button>
          <Button
            variant="ghost"
            className="rounded-control border-transparent bg-transparent px-6 text-ink-2 shadow-none hover:!translate-y-0 hover:bg-live-tint hover:text-link active:!scale-[0.97]"
          >
            See the source
          </Button>
          <Button
            variant="continuation"
            size="icon"
            aria-label="Add to saved items"
          >
            <Plus aria-hidden />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-control bg-hover p-6">
          <Button variant="continuation" className="px-6" disabled>
            Unavailable
          </Button>
          <Button variant="continuation" className="px-6" status="pending">
            Checking source
          </Button>
          <Button variant="continuation" className="px-6" status="success">
            Saved
          </Button>
          <Button
            variant="ghost"
            className="rounded-control border-transparent bg-[color-mix(in_srgb,var(--color-error-ink)_12%,transparent)] text-error-ink shadow-none hover:!translate-y-0 hover:bg-[color-mix(in_srgb,var(--color-error-ink)_18%,transparent)] active:!scale-[0.97]"
          >
            Remove
          </Button>
        </div>

        <p className="text-meta leading-body text-ink-3">
          Press feedback is immediate at 0.97 scale. Release settles over the
          shared 150ms micro duration. Pending remains static; success replaces
          content without looping motion.
        </p>
      </section>
    </main>
  );
}

const buttonDirections = {
  "Continuation · Selected": <ContinuationButtonStudy />,
};

export default buttonDirections;
