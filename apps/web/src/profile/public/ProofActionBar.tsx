"use client";

/** Public work actions: contact (or copy link), share, and QR. */

import { useCallback, useState } from "react";

import { say } from "@/components/patterns/Say/say";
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

interface ContactLink {
  href: string;
  label: string;
}

interface ProofActionBarProps {
  /** Builder's display name. Used for QR alt + share copy. */
  name: string;
  /** Canonical work record URL. Used for clipboard + socials + QR. */
  profileUrl: string;
  /** Resolved contact channel, if the builder published one. */
  contactLink: ContactLink | null;
  /** Visual emphasis. `hero` = full-width primary on small screens. */
  density?: "hero" | "compact";
}

export function ProofActionBar({
  name,
  profileUrl,
  contactLink,
  density = "hero",
}: ProofActionBarProps) {
  const [qrOpen, setQrOpen] = useState(false);
  const qrSrc = useQrCodeDataUrl(profileUrl, qrOpen);

  const handleCopyLink = useCallback(async () => {
    const ok = await copyText(profileUrl);
    if (ok) {
      say({
        look: "toast",
        tone: "done",
        text: "Profile link copied",
        irreversible: true,
      });
    } else {
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn’t copy the link",
        irreversible: true,
      });
    }
  }, [profileUrl]);

  const handleCopyAsApplication = useCallback(async () => {
    const snippet = `${profileUrl}`;
    const ok = await copyText(snippet);
    if (ok) {
      say({
        look: "toast",
        tone: "done",
        text: "Application snippet copied",
        irreversible: true,
      });
    } else {
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn’t copy the snippet",
        irreversible: true,
      });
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
      "Check out my project-backed profile on Buffalo Projects.",
    );
    window.open(
      `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      "_blank",
      "noopener,noreferrer,width=600,height=400",
    );
  }, [profileUrl]);

  const primary = contactLink ? (
    <ButtonLink
      href={contactLink.href}
      target="_blank"
      rel="noopener noreferrer"
      size={density === "hero" ? "md" : "sm"}
      className={density === "hero" ? "w-full" : undefined}
    >
      <span>{contactLink.label}</span>
      <Send aria-hidden />
    </ButtonLink>
  ) : (
    <Button
      onClick={() => void handleCopyLink()}
      size={density === "hero" ? "md" : "sm"}
      className={density === "hero" ? "w-full" : undefined}
    >
      Copy profile link
      <Link2 aria-hidden />
    </Button>
  );

  const displayUrl = profileUrl.replace(/^https?:\/\//, "");
  const containerClass =
    density === "hero"
      ? "flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
      : "flex flex-wrap items-center gap-2";
  const primaryWrapperClass =
    density === "hero" ? "sm:w-auto sm:min-w-[200px]" : "";
  const controls = (
    <div className={containerClass}>
      <div className={primaryWrapperClass}>{primary}</div>
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size={density === "hero" ? "md" : "sm"}>
              <Share2 aria-hidden />
              Share
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onSelect={() => void handleCopyLink()}>
              <Link2 aria-hidden className="size-4" />
              Copy link
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void handleCopyAsApplication()}>
              <Send aria-hidden className="size-4" />
              Copy as application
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
        <Surface variant="raised" padding="xs" className="sticky bottom-4 z-40">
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
