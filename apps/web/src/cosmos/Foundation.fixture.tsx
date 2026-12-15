import { Button } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Tag";

const colorRoles = [
  ["Field", "var(--color-canvas)"],
  ["Field subtle", "var(--color-hover)"],
  ["Surface", "var(--color-card)"],
  ["Raised", "var(--color-card)"],
  ["Hover", "var(--color-hover)"],
  ["Pressed", "var(--color-hover)"],
  ["Orientation", "var(--color-live-tint)"],
  ["Buffalo blue", "var(--color-action)"],
  ["Event coral", "var(--color-error)"],
  ["Ink", "var(--color-ink)"],
  ["Muted ink", "var(--color-ink-2)"],
] as const;

function Foundation() {
  return (
    <main className="mx-auto grid max-w-5xl gap-12 py-6">
      <header className="max-w-3xl">
        <p className="text-meta font-medium uppercase tracking-micro text-ink-2">
          Buffalo Projects design system
        </p>
        <h1 className="mt-4 max-w-[14ch] text-page font-medium leading-tight sm:text-hero">
          A quiet shell for work that matters.
        </h1>
        <p className="mt-6 max-w-[62ch] text-body leading-body text-ink-2">
          Warm field, precise ink, and clear blue reserved for action, focus,
          selection, connection, and live activity.
        </p>
      </header>

      <section aria-labelledby="color-heading">
        <h2 id="color-heading" className="text-title font-medium">
          Color roles
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {colorRoles.map(([label, color]) => (
            <div key={label} className="text-body">
              <div
                className="h-24 rounded-control border border-line"
                style={{ background: color }}
              />
              <p className="mt-2 font-medium">{label}</p>
              <code className="text-meta text-ink-2">{color}</code>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="type-heading" className="grid gap-6">
        <h2 id="type-heading" className="text-title font-medium">
          Typography
        </h2>
        <p className="max-w-[18ch] text-[var(--text-hero)] font-medium leading-[var(--leading-tight)]">
          Increase what people can make happen.
        </p>
        <p className="max-w-[68ch] text-body leading-[var(--leading-body)] text-ink-2">
          General Sans serves display, interface, reading, and data roles while
          the system keeps those semantic roles independently named.
        </p>
      </section>

      <section aria-labelledby="language-heading">
        <h2 id="language-heading" className="text-title font-medium">
          Interface language
        </h2>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Button variant="continuation">Move this forward</Button>
          <Button>Primary utility</Button>
          <Button variant="outline">See the source</Button>
          <Tag>Buffalo</Tag>
          <Tag tone="success">Current</Tag>
        </div>
      </section>
    </main>
  );
}

export default Foundation;
