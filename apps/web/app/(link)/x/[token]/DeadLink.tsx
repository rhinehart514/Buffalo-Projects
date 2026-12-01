import Link from "next/link";
import type { ReactNode } from "react";

import { ButtonLink } from "@/components/ui/Button";
import {
  Plate,
  PlateContent,
  PlateDescription,
  PlateFooter,
  PlateTitle,
} from "@/components/ui/Plate";
import { Link2Off } from "@/icons";

/**
 * What a link that opens nothing says, with the way back to the site. It
 * fills the screen on its own, so it fits the bare link pages and the public
 * ones alike.
 */
export function DeadLink({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh items-center justify-center px-5 py-16 text-center">
      <Plate radius="lg" padding="xl" className="w-full max-w-110">
        <PlateContent className="items-center gap-2">
          <Link2Off
            size={24}
            strokeWidth={1.5}
            className="mb-2 text-foreground-tertiary"
            aria-hidden
          />
          <PlateTitle as="h1">This link doesn&rsquo;t work.</PlateTitle>
          <PlateDescription className="mx-auto max-w-sm">
            {children}
          </PlateDescription>
        </PlateContent>
        <PlateFooter className="justify-center">
          <ButtonLink render={<Link href="/" />} variant="secondary" size="lg">
            Go to Buffalo Projects
          </ButtonLink>
        </PlateFooter>
      </Plate>
    </div>
  );
}
