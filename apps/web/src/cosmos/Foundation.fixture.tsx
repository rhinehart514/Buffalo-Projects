import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Chip";

const colorRoles = [
  ["Field", "var(--bp-field)"],
  ["Field subtle", "var(--bp-field-secondary)"],
  ["Surface", "var(--bp-surface)"],
  ["Raised", "var(--bp-surface-raised)"],
  ["Hover", "var(--bp-surface-hover)"],
  ["Pressed", "var(--bp-surface-pressed)"],
  ["Orientation", "var(--bp-orientation)"],
  ["Buffalo blue", "var(--bp-blue)"],
  ["Event coral", "var(--bp-map-event)"],
  ["Ink", "var(--bp-text)"],
  ["Muted ink", "var(--bp-text-muted)"],
] as const;

function Foundation() {
  return (
    <main className="mx-auto grid max-w-5xl gap-12 py-6">
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--bp-text-muted)]">
          Buffalo Projects design system
        </p>
        <h1 className="mt-4 max-w-[14ch] text-4xl font-semibold leading-none sm:text-6xl">
          A quiet shell for work that matters.
        </h1>
        <p className="mt-6 max-w-[62ch] text-base leading-relaxed text-[var(--bp-text-muted)]">
          Warm field, precise ink, and clear blue reserved for action, focus,
          selection, connection, and live activity.
        </p>
      </header>

      <section aria-labelledby="color-heading">
        <h2 id="color-heading" className="text-xl font-semibold">
          Color roles
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {colorRoles.map(([label, color]) => (
            <div key={label} className="text-sm">
              <div
                className="h-24 rounded-control border border-[var(--bp-border)]"
                style={{ background: color }}
              />
              <p className="mt-2 font-medium">{label}</p>
              <code className="text-xs text-[var(--bp-text-muted)]">
                {color}
              </code>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="type-heading" className="grid gap-6">
        <h2 id="type-heading" className="text-xl font-semibold">
          Typography
        </h2>
        <p className="max-w-[18ch] text-[var(--bp-size-statement)] font-semibold leading-[var(--bp-leading-display)]">
          Increase what people can make happen.
        </p>
        <p className="max-w-[var(--bp-measure-reading)] text-sm leading-[var(--bp-leading-body)] text-[var(--bp-text-muted)]">
          General Sans serves display, interface, reading, and data roles while
          the system keeps those semantic roles independently named.
        </p>
      </section>

      <section aria-labelledby="language-heading">
        <h2 id="language-heading" className="text-xl font-semibold">
          Interface language
        </h2>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Button variant="continuation">Move this forward</Button>
          <Button>Primary utility</Button>
          <Button variant="outline">See the source</Button>
          <Tag>Buffalo</Tag>
          <Badge variant="success" appearance="light">
            Current
          </Badge>
        </div>
      </section>
    </main>
  );
}

export default Foundation;
