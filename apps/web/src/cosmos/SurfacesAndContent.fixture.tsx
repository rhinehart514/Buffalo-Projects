import { Bento, BentoTile } from "@/components/composition/Bento";
import { Button } from "@/components/ui/Button";
import { Display } from "@/components/ui/Display";
import { PageHeader, PageShell } from "@/components/ui/PageShell";
import {
  Plate,
  PlateContent,
  PlateDescription,
  PlateFooter,
  PlateHeader,
  PlateMeta,
  PlateTitle,
} from "@/components/ui/Plate";
import { StatusWord } from "@/components/ui/StatusWord";
import { Tag } from "@/components/ui/Tag";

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
          Plate elevation roles
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Plate variant="surface">Panel: the ordinary flat boundary.</Plate>
          <Plate variant="raised">
            Raised: a lifted fill for temporary tools.
          </Plate>
          <Plate variant="selected">Accent: quiet contextual emphasis.</Plate>
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="cards-heading">
        <h2 id="cards-heading" className="text-lg font-semibold">
          Plate anatomy and variants
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Plate>
            <PlateHeader>
              <PlateMeta>Observed today · Official source</PlateMeta>
              <PlateTitle>Frontend engineer</PlateTitle>
              <PlateDescription>
                One source-backed opening represented as a bounded object.
              </PlateDescription>
            </PlateHeader>
            <PlateContent>
              <p className="text-sm">Buffalo · Hybrid · Full time</p>
            </PlateContent>
            <PlateFooter>
              <Button size="sm">View source</Button>
              <Button size="sm" variant="ghost">
                Save
              </Button>
            </PlateFooter>
          </Plate>
          <Plate variant="selected">
            <PlateHeader>
              <PlateMeta>Selected evidence</PlateMeta>
              <PlateTitle>Why this matters</PlateTitle>
              <PlateDescription>
                The selection treatment preserves source and context.
              </PlateDescription>
            </PlateHeader>
          </Plate>
          <Plate variant="warning">
            <PlateTitle>Uncertain</PlateTitle>
            <PlateDescription className="mt-2">
              The source and record disagree about timing.
            </PlateDescription>
          </Plate>
          <Plate variant="success">
            <PlateTitle>Verified</PlateTitle>
            <PlateDescription className="mt-2">
              The source supports this current claim.
            </PlateDescription>
          </Plate>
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
            <StatusWord status="live" className="text-inherit" />
            <h3 className="mt-auto text-xl font-semibold text-inherit">
              4 meaningful changes
            </h3>
          </BentoTile>
          <BentoTile tone="media" padding="none">
            <div className="flex h-full min-h-40 items-end bg-[var(--bp-winter-sky)] p-6">
              <Tag>Place evidence</Tag>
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
          <Plate padding="md">
            The useful object remains the center of gravity.
          </Plate>
        </PageShell>
      </section>
    </main>
  );
}

export default SurfacesAndContent;
