import { MapPin } from "lucide-react";
import Link from "next/link";

import {
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui-next";

export const dynamic = "force-dynamic";

/**
 * 404 Not Found page.
 */
export default function NotFound() {
  return (
    <main
      role="main"
      className="relative flex min-h-screen items-center justify-center bg-background px-5 py-12"
    >
      <div className="relative w-full max-w-[440px]">
        <Card padding="xl" className="text-center">
          <CardHeader className="mb-0 items-center">
            <MapPin
              aria-hidden
              className="size-6 text-foreground-secondary"
              strokeWidth={1.5}
            />
            <p className="mt-3 text-4xl font-bold text-foreground-secondary">
              404
            </p>
            <CardTitle as="h1" className="mt-3 text-lg">
              That page doesn&apos;t exist.
            </CardTitle>
            <CardDescription>
              It may have moved, or the link might be wrong.
            </CardDescription>
          </CardHeader>

          <CardFooter className="flex-col items-stretch gap-3">
            <Button asChild size="lg" block>
              <Link href="/">Go home</Link>
            </Button>
            <Button asChild variant="ghost" size="lg" block>
              <Link href="/example">View example profile</Link>
            </Button>
          </CardFooter>
        </Card>

        <p className="mt-4 text-center text-xs text-foreground-secondary">
          Buffalo Projects
        </p>
      </div>
    </main>
  );
}
