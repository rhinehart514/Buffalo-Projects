import type { Metadata } from "next";
import Link from "next/link";

import {
  Button,
  Card,
  CardDescription,
  CardHeader,
} from "@/components/ui-next";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Discovery paused — Buffalo Projects";
const DESCRIPTION =
  "Org discovery is deferred while Buffalo Projects focuses this launch on builders showing their work and sending one link.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: `${SITE_URL}/discover`,
  },
  robots: { index: false, follow: true },
};

export default function DiscoverPage() {
  return (
    <div className="bg-background text-foreground">
      <section>
        <div className="mx-auto flex min-h-[72vh] max-w-[920px] flex-col justify-center px-6 py-24 md:px-10">
          <p className="eyebrow">Deferred for launch</p>
          <h1 className="mt-6 max-w-[14ch] text-[48px] font-semibold leading-[0.98] tracking-normal text-foreground sm:text-[72px] md:text-[88px]">
            Discovery is paused.
          </h1>
          <p className="mt-7 max-w-[58ch] text-[16px] leading-[1.6] text-foreground-secondary md:text-[18px]">
            Buffalo Projects is launching around builders showing their work and
            sending one link — not orgs searching a directory. Org discovery
            stays out of the public launch until there are enough builders to
            make it worth searching.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/join">Show your work</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/example">See an example</Link>
            </Button>
          </div>

          <Card variant="panel" padding="lg" className="mt-12 max-w-[620px]">
            <CardHeader>
              <CardDescription className="text-[14px] leading-6">
                No search or org-account flow is open right now. This page is
                noindexed so it does not compete with the public-now launch.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>
    </div>
  );
}
