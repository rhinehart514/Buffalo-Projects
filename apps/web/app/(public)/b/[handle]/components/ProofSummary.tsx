import type { PublicBuilder, PublicProject, PublicVouch } from "./publicTypes";

import { Button, Surface } from "@/components/ui-next";

interface ProofSummaryProps {
  builder: PublicBuilder;
  vouches: PublicVouch[];
  featuredProject: PublicProject | undefined;
  contactLink: { href: string; label: string } | null;
}

type Pull =
  | { kind: "vouch"; text: string; author: string; role?: string }
  | { kind: "ask"; text: string }
  | { kind: "claim"; text: string };

function pickPull(
  vouches: PublicVouch[],
  featuredProject: PublicProject | undefined,
): Pull | null {
  for (const vouch of vouches) {
    const text = vouch.text?.trim();
    const author = vouch.authorName?.trim();
    if (text && author) {
      return {
        kind: "vouch",
        text,
        author,
        role: vouch.authorRole ?? undefined,
      };
    }
  }
  const ask = featuredProject?.currentAsk?.trim();
  if (ask) {
    return { kind: "ask", text: ask };
  }
  const firstClaim = featuredProject?.proofStatements?.[0]?.trim();
  if (firstClaim) {
    return { kind: "claim", text: firstClaim };
  }
  return null;
}

export function ProofSummary({
  builder,
  vouches,
  featuredProject,
  contactLink,
}: ProofSummaryProps) {
  const pull = pickPull(vouches, featuredProject);
  if (!pull) {
    return null;
  }

  const eyebrowLabel =
    pull.kind === "vouch"
      ? "On the record"
      : pull.kind === "ask"
        ? `${builder.name.split(" ")[0]}'s current ask`
        : "Strongest claim";

  return (
    <Surface as="section" variant="raised" radius="lg" padding="lg">
      <p className="eyebrow">{eyebrowLabel}</p>
      <blockquote className="mt-4 max-w-[58ch] text-[22px] font-medium leading-[1.35] text-foreground sm:text-[26px]">
        &ldquo;{pull.text}&rdquo;
      </blockquote>
      {pull.kind === "vouch" ? (
        <p className="mt-5 text-[13px] text-foreground-secondary">
          — {pull.author}
          {pull.role ? (
            <span className="text-foreground-tertiary"> / {pull.role}</span>
          ) : null}
        </p>
      ) : null}

      <div className="mt-7 flex flex-wrap gap-2">
        <Button asChild size="lg">
          <a href="#projects">Inspect work</a>
        </Button>
        {contactLink ? (
          <Button asChild variant="secondary" size="lg">
            <a
              href={contactLink.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {contactLink.label}
            </a>
          </Button>
        ) : null}
      </div>
    </Surface>
  );
}
