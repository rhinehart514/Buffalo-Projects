import { Bento, BentoTile } from "@/components/composition/Bento";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
} from "@/components/ui/Card";
import { Display } from "@/components/ui/Display";
import { MaterialLayer } from "@/components/ui/MaterialLayer";
import { StatusGlyph } from "@/components/ui/StatusGlyph";
import { PageHeader, PageShell, Surface } from "@/components/ui/Surface";

function SurfacesAndContent() {
  return (
    <main className="mx-auto grid max-w-5xl gap-12 py-6">
      <header>
        <p className="eyebrow-strong">Content and surfaces</p>
        <Display as="h1" size="lg" className="mt-4 max-w-[16ch]">
          Boundaries appear only when they carry meaning.
        </Display>
      </header>

      <section className="grid gap-4" aria-labelledby="display-heading">
        <h2 id="display-heading" className="text-lg font-semibold">
          Display scale
        </h2>
        <Display as="p" size="xl">
          One consequential statement.
        </Display>
        <Display as="p" size="lg">
          One section argument.
        </Display>
        <Display as="p" size="md">
          One supporting band.
        </Display>
      </section>

      <section className="grid gap-4" aria-labelledby="surface-heading">
        <h2 id="surface-heading" className="text-lg font-semibold">
          Surface and material depth
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Surface variant="panel">Panel: the ordinary flat boundary.</Surface>
          <Surface variant="raised">Raised: a stronger border step.</Surface>
          <Surface variant="accent">Accent: quiet contextual emphasis.</Surface>
          <MaterialLayer tone="quiet" className="rounded-control p-6">
            Quiet material layer
          </MaterialLayer>
          <MaterialLayer tone="strong" className="rounded-control p-6">
            Strong temporary layer
          </MaterialLayer>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="cards-heading">
        <h2 id="cards-heading" className="text-lg font-semibold">
          Card anatomy and variants
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardMeta>Observed today · Official source</CardMeta>
              <CardTitle>Frontend engineer</CardTitle>
              <CardDescription>
                One source-backed opening represented as a bounded object.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm">Buffalo · Hybrid · Full time</p>
            </CardContent>
            <CardFooter>
              <Button size="sm">View source</Button>
              <Button size="sm" variant="ghost">
                Save
              </Button>
            </CardFooter>
          </Card>
          <Card selected variant="evidence">
            <CardHeader>
              <CardMeta>Selected evidence</CardMeta>
              <CardTitle>Why this matters</CardTitle>
              <CardDescription>
                The selection treatment preserves source and context.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card variant="warning">
            <CardTitle>Uncertain</CardTitle>
            <CardDescription className="mt-2">
              The source and record disagree about timing.
            </CardDescription>
          </Card>
          <Card variant="success">
            <CardTitle>Verified</CardTitle>
            <CardDescription className="mt-2">
              The source supports this current claim.
            </CardDescription>
          </Card>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="bento-heading">
        <h2 id="bento-heading" className="text-lg font-semibold">
          Bento object composition
        </h2>
        <Bento>
          <BentoTile span={2} tone="raised">
            <p className="eyebrow-strong">Strongest current move</p>
            <h3 className="mt-4 text-2xl font-semibold">
              Talk to the source before Friday.
            </h3>
            <p className="mt-4 text-sm text-foreground-secondary">
              A wide tile earns its span because the decision is primary.
            </p>
          </BentoTile>
          <BentoTile tone="dark">
            <StatusGlyph status="live" />
            <h3 className="mt-auto text-xl font-semibold text-inherit">
              4 meaningful changes
            </h3>
          </BentoTile>
          <BentoTile tone="media" padding="none">
            <div className="flex h-full min-h-40 items-end bg-[var(--bp-winter-sky)] p-6">
              <Badge>Place evidence</Badge>
            </div>
          </BentoTile>
          <BentoTile
            span={4}
            interactive
            as="button"
            type="button"
            className="text-left"
          >
            <p className="eyebrow-strong">Interactive object</p>
            <h3 className="mt-2 text-xl font-semibold">
              Open the complete Project brief
            </h3>
          </BentoTile>
        </Bento>
      </section>

      <section
        className="overflow-hidden rounded-control border border-border"
        aria-labelledby="shell-heading"
      >
        <h2 id="shell-heading" className="sr-only">
          Page shell and header
        </h2>
        <PageShell
          className="min-h-0"
          contentClassName="py-6 md:pl-6"
          header={
            <PageHeader
              eyebrow="Your work"
              title="Return to what changed"
              description="The shell supplies structure without becoming a universal dashboard."
              actions={<Button size="sm">Continue</Button>}
            />
          }
        >
          <Surface padding="md">
            The useful object remains the center of gravity.
          </Surface>
        </PageShell>
      </section>
    </main>
  );
}

export default SurfacesAndContent;
