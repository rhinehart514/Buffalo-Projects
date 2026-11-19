"use client";

/**
 * The one bar on a public profile. A visitor gets the way to reach the person
 * (or the link to copy), Share and QR. The page's owner gets their page's
 * visibility, Edit work and the same Share and QR, never Contact: owner
 * controls only ever render for the signed-in owner.
 */

import Link from "next/link";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Surface } from "@/components/ui/Surface";
import { Linkedin, Link2, QrCode, Share2, Send, X } from "@/icons";
import { copyText, useQrCodeDataUrl } from "@/lib/shareLink";
import {
  subscribeToFirebaseAuth,
  useProfileOwner,
  type SubscribeToOwnerAuth,
} from "@/profile/owner";

interface ContactLink {
  href: string;
  label: string;
}

/** Who can see the page, in a word. Anything unknown reads as Private. */
function privacyWord(privacy: string | undefined): string {
  return privacy === "public"
    ? "Public"
    : privacy === "link"
      ? "Link-only"
      : "Private";
}

interface ProofActionBarProps {
  /** Builder's display name. Used for QR alt + share copy. */
  name: string;
  /** The page's handle, to tell its owner from a visitor. */
  handle: string;
  /** Who can see the page, shown to its owner only. */
  privacy?: string | undefined;
  /** Canonical work record URL. Used for clipboard + socials + QR. */
  profileUrl: string;
  /** Resolved contact channel, if the builder published one. */
  contactLink: ContactLink | null;
  /**
   * Whether the record has published work. With work the bar holds to the
   * foot of the screen as you read; without, it sits quietly in the page.
   */
  hasWork: boolean;
  subscribeToAuth?: SubscribeToOwnerAuth;
}

export function ProofActionBar({
  name,
  handle,
  privacy,
  profileUrl,
  contactLink,
  hasWork,
  subscribeToAuth = subscribeToFirebaseAuth,
}: ProofActionBarProps) {
  const isOwner = useProfileOwner(handle, subscribeToAuth) !== null;
  const density = hasWork ? "hero" : "compact";
  const [qrOpen, setQrOpen] = useState(false);
  const qrSrc = useQrCodeDataUrl(profileUrl, qrOpen);

  const handleCopyLink = useCallback(async () => {
    const ok = await copyText(profileUrl);
    if (ok) {
      toast.success("Profile link copied");
    } else {
      toast.error("Couldn’t copy the link");
    }
  }, [profileUrl]);

  const handleLinkedInShare = useCallback(() => {
    const url = encodeURIComponent(profileUrl);
    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      "_blank",
      "noopener,noreferrer,width=600,height=600",
    );
  }, [profileUrl]);

  const handleXShare = useCallback(() => {
    const url = encodeURIComponent(profileUrl);
    const text = encodeURIComponent(
      isOwner
        ? "My work, on Buffalo Projects."
        : `${name}’s work, on Buffalo Projects.`,
    );
    window.open(
      `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      "_blank",
      "noopener,noreferrer,width=600,height=400",
    );
  }, [isOwner, name, profileUrl]);

  // A visitor with nothing to read and no way to reach the person gets no bar.
  if (!isOwner && !hasWork && !contactLink) {
    return null;
  }

  const size = density === "hero" ? "md" : "sm";
  const wide = density === "hero" ? "w-full sm:w-auto" : undefined;
  const primary = isOwner ? (
    <div className="flex min-w-0 items-center gap-2">
      <Link
        href="/app/settings#account"
        title="Who can see this page"
        className="shrink-0 rounded-control focus-blue"
      >
        <Badge
          variant={privacy === "public" ? "success" : "secondary"}
          size="sm"
          className="whitespace-nowrap"
        >
          {privacyWord(privacy)}
        </Badge>
      </Link>
      <ButtonLink render={<Link href="/app" />} size={size} className={wide}>
        Edit work
      </ButtonLink>
    </div>
  ) : contactLink ? (
    <ButtonLink
      href={contactLink.href}
      target="_blank"
      rel="noopener noreferrer"
      size={size}
      className={wide}
    >
      <span>{contactLink.label}</span>
      <Send aria-hidden />
    </ButtonLink>
  ) : (
    <Button onClick={() => void handleCopyLink()} size={size} className={wide}>
      Copy profile link
      <Link2 aria-hidden />
    </Button>
  );

  const displayUrl = profileUrl.replace(/^https?:\/\//, "");
  const controls = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0 flex-1 sm:flex-none">{primary}</div>
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size={size}>
              <Share2 aria-hidden />
              Share
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onSelect={() => void handleCopyLink()}>
              <Link2 aria-hidden className="size-4" />
              Copy link
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={handleLinkedInShare}>
              <Linkedin aria-hidden className="size-4" />
              Share on LinkedIn
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={handleXShare}>
              <X aria-hidden className="size-4" />
              Share on X
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Dialog.Trigger
          render={
            <Button variant="secondary" size="icon" aria-label="Show QR code">
              <QrCode aria-hidden />
            </Button>
          }
        />
      </div>
    </div>
  );

  return (
    <Dialog.Root open={qrOpen} onOpenChange={setQrOpen}>
      {density === "hero" ? (
        <Surface
          variant="raised"
          padding="xs"
          className="sticky bottom-4 z-40"
          aria-label={isOwner ? "Your page" : `Reach ${name}`}
          role="region"
        >
          {controls}
        </Surface>
      ) : (
        controls
      )}

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[70] bg-background/85" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-[70] w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 focus:outline-hidden">
          <Card
            variant="panel"
            padding="lg"
            radius="xl"
            className="relative w-full text-center"
          >
            <Dialog.Close
              render={
                <Button
                  type="button"
                  aria-label="Close QR code"
                  variant="ghost"
                  size="icon"
                  className="absolute right-3 top-3 text-foreground-secondary"
                >
                  <X strokeWidth={1.5} aria-hidden />
                </Button>
              }
            />
            <CardHeader className="mx-auto mb-5 max-w-[17rem] items-center pr-8">
              <Dialog.Title className="text-base font-semibold">
                Share {name}&apos;s profile
              </Dialog.Title>
              <Dialog.Description className="text-[13px] text-foreground-secondary">
                Scan to open this work page.
              </Dialog.Description>
            </CardHeader>
            <CardContent className="items-center">
              <div className="mb-5 flex justify-center">
                {/* Data-URL output from `qrcode`. next/image cannot optimize an
                    in-memory data URL, so a plain image is correct here. */}
                {qrSrc ? (
                  <img
                    src={qrSrc}
                    alt={`QR code linking to ${name}'s profile`}
                    width={256}
                    height={256}
                    className="rounded-card border border-border"
                  />
                ) : (
                  <Surface
                    aria-label="Generating QR code"
                    variant="accent"
                    radius="lg"
                    padding="none"
                    className="flex size-64 items-center justify-center text-xs text-foreground-secondary"
                  >
                    Generating QR
                  </Surface>
                )}
              </div>
              <p className="font-sans text-xs text-foreground/40">
                {displayUrl}
              </p>
            </CardContent>
          </Card>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
