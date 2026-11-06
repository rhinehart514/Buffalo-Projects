"use client";

import Link from "next/link";

import { useClipboard } from "@/components/common/useClipboard";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { MaterialLayer } from "@/components/ui/MaterialLayer";
import { useProfileOwner } from "@/profile/owner";

interface Props {
  handle: string;
  privacy?: string;
}

const PRIVACY_LABELS: Record<string, string> = {
  private: "Private",
  public: "Public",
  link: "Link-only",
};

/** Owner-only essentials: know visibility, edit the work, or copy the link. */
export function OwnerToolbar({ handle, privacy }: Props) {
  const isOwner = useProfileOwner(handle) !== null;
  const { copied, copy } = useClipboard();

  if (!isOwner) {
    return null;
  }

  return (
    <div
      aria-label="Owner-only page tools"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md"
    >
      <MaterialLayer
        tone="strong"
        className="flex flex-wrap items-center justify-center gap-2 rounded-shell p-2"
      >
        <Link href="/app/profile" title="Change profile publication">
          <Badge
            variant={privacy === "public" ? "success" : "secondary"}
            appearance="light"
            size="sm"
          >
            {PRIVACY_LABELS[privacy ?? "private"] ?? "Private"}
          </Badge>
        </Link>
        <ButtonLink
          render={<Link href="/app" />}
          size="sm"
          className="min-h-11"
        >
          Edit work
        </ButtonLink>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="min-h-11"
          onClick={() => void copy(window.location.href)}
        >
          {copied ? "Copied" : "Copy link"}
        </Button>
      </MaterialLayer>
    </div>
  );
}
