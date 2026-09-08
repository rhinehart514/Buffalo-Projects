import {
  Field,
  Frame,
  Inspector,
  Inset,
} from "@/components/composition/SystemComposition";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";

function SpatialComposition() {
  return (
    <main className="grid gap-8 py-6">
      <header className="mx-auto w-full max-w-5xl">
        <p className="eyebrow-strong">Spatial composition</p>
        <h1 className="mt-2 text-3xl font-semibold">
          Field, frame, inspector, and readable inset
        </h1>
      </header>

      <div className="h-[720px] overflow-hidden rounded-control border border-[var(--bp-border-strong)]">
        <Field
          aria-label="Example intelligence field"
          className="min-h-full [--bp-rail-width:0px]"
        >
          <Frame aria-label="Primary result" className="p-6 sm:p-6">
            <Inset>
              <p className="eyebrow-strong">Buffalo now</p>
              <h2 className="mt-4 max-w-[18ch] text-3xl font-semibold">
                Current paths that can materially move this Project forward.
              </h2>
              <p className="mt-4 max-w-[60ch] text-sm leading-6 text-[var(--bp-text-muted)]">
                The frame owns the primary bounded working region. The inset
                constrains readable material without centering every surface.
              </p>
            </Inset>
            <div className="mt-8 grid gap-4">
              <Card selected>
                <Badge variant="success" appearance="light">
                  Strongest move
                </Badge>
                <CardTitle className="mt-4">
                  Contact the program owner before September 12
                </CardTitle>
                <CardDescription className="mt-2">
                  The source changed its deadline yesterday.
                </CardDescription>
              </Card>
              <Card>
                <CardTitle>Review the open procurement brief</CardTitle>
                <CardDescription className="mt-2">
                  Source observed today · confidence high
                </CardDescription>
              </Card>
            </div>
          </Frame>
          <Inspector aria-label="Selected result details" className="p-6">
            <p className="eyebrow-strong">Inspector</p>
            <h2 className="mt-4 text-lg font-semibold">Program owner</h2>
            <p className="mt-4 text-sm leading-6 text-[var(--bp-text-muted)]">
              Contextual facts, source, uncertainty, and legitimate next action
              stay beside the selected object.
            </p>
            <Button className="mt-6" size="sm">
              Open source
            </Button>
          </Inspector>
        </Field>
      </div>
    </main>
  );
}

export default SpatialComposition;
