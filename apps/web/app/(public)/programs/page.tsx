import type { Metadata } from "next";
import Link from "next/link";

import { Button, Card, CardDescription, CardHeader } from "@/components/ui-next";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Programs paused — Buffalo Projects";
const DESCRIPTION =
  "Programs are deferred while Buffalo Projects focuses this public launch on proof pages, vouches, and builder discovery.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/programs`,
  },
  robots: { index: false, follow: true },
};

export default function ProgramsPage() {
  return (
    <div className="bg-background text-foreground">
      <section>
        <div className="mx-auto flex min-h-[72vh] max-w-[920px] flex-col justify-center px-6 py-24 md:px-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Deferred for launch
          </p>
          <h1 className="mt-6 max-w-[12ch] text-[48px] font-semibold leading-[0.98] tracking-normal text-foreground sm:text-[72px] md:text-[88px]">
            Programs are paused.
          </h1>
          <p className="mt-7 max-w-[58ch] text-[16px] leading-[1.6] text-foreground-secondary md:text-[18px]">
            Buffalo Projects is launching around proof pages, vouches, and
            builder discovery first. Program posting stays out of the public
            launch surface until that workflow is ready.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/discover">Open Discover</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/join">Publish your work</Link>
            </Button>
          </div>

          <Card variant="panel" padding="lg" className="mt-12 max-w-[620px]">
            <CardHeader>
              <CardDescription className="text-[14px] leading-6">
                Existing program routes remain available for internal testing,
                but this page is noindexed and excluded from the generated
                sitemap so it does not compete with the public-now launch.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>
    </div>
  );
}
