import { Button } from "@/components/ui/Button";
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
        <h1 className="mt-4 text-page">
          Boundaries appear only when they carry meaning.
        </h1>
      </header>

      <section className="grid gap-4" aria-labelledby="surface-heading">
        <h2 id="surface-heading" className="text-title font-medium">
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
        <h2 id="cards-heading" className="text-title font-medium">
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
              <p className="text-body">Buffalo · Hybrid · Full time</p>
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

      <section className="grid gap-4" aria-labelledby="words-heading">
        <h2 id="words-heading" className="text-title font-medium">
          Status words and tags
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <StatusWord status="live" />
          <StatusWord status="building" />
          <StatusWord status="failed" />
          <Tag>Place evidence</Tag>
        </div>
      </section>
    </main>
  );
}

export default SurfacesAndContent;
