import { Button, Card, CardDescription, CardMeta } from "@/components/ui-next";
import { trackClick } from "@/lib/trackClick";

interface Props {
  currentAsk: string;
  contactLink: { href: string; label: string } | null;
  handle: string;
  projectId: string;
}

export function ProjectAskCard({
  currentAsk,
  contactLink,
  handle,
  projectId,
}: Props) {
  return (
    <Card padding="lg">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardMeta>Current ask</CardMeta>
          <CardDescription className="mt-2 text-sm leading-6 text-foreground">
            {currentAsk}
          </CardDescription>
        </div>
        {contactLink ? (
          <Button asChild size="lg" className="w-fit shrink-0">
            <a
              href={contactLink.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackClick({
                  type: "contact",
                  handle,
                  projectId,
                  targetUrl: contactLink.href,
                })
              }
            >
              Respond
            </a>
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
