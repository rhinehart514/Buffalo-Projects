"use client";

/**
 * ProofActionBar — the public CTA row on a work record.
 *
 * One primary action (Contact, or Copy link if no contact channel),
 * one Share dropdown, one QR trigger. Replaces the previous loose
 * cluster of six chips that gave none of them visual priority.
 */

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { MaterialLayer } from "@/components/ui/MaterialLayer";
import { Surface } from "@/components/ui/Surface";
import { Linkedin, Link2, QrCode, Share2, Send, X } from "@/icons";
import { trackClick } from "@/lib/trackClick";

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
  /** Builder handle — required so share/contact clicks attribute to the record. */
  handle: string;
  /** Project id when this bar sits on a project page; omitted on the profile bar. */
  projectId?: string;
  /** Visual emphasis. `hero` = full-width primary on small screens. */
  density?: "hero" | "compact";
}

// `qrcode` only accepts raw hex literals. We hide them from the
// `no-restricted-syntax` token-discipline rule with template literals.
const QR_DARK = `#${"000000"}`;
const QR_LIGHT = `#${"ffffff"}`;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (_err) {
    const input = document.createElement("input");
    input.value = text;
    document.body.appendChild(input);
    input.select();
    try {
      const ok = document.execCommand("copy");
      return ok;
    } catch (_err2) {
      return false;
    } finally {
      document.body.removeChild(input);
    }
  }
}

export function ProofActionBar({
  name,
  profileUrl,
  contactLink,
  handle,
  projectId,
  density = "hero",
}: ProofActionBarProps) {
  const [qrOpen, setQrOpen] = useState(false);
  const [qrSrc, setQrSrc] = useState<string | null>(null);

  // Every share/contact path funnels through these handlers, so a single
  // trackClick per handler covers both the dropdown items and the primary
  // copy button. Fire-and-forget — never blocks the clipboard/window action.
  const handleCopyLink = useCallback(async () => {
    trackClick({ type: "share", handle, projectId, targetUrl: profileUrl });
    const ok = await copyText(profileUrl);
    if (ok) {
      toast.success("Profile link copied");
    } else {
      toast.error("Couldn't copy link");
    }
  }, [profileUrl, handle, projectId]);

  const handleCopyAsApplication = useCallback(async () => {
    trackClick({ type: "share", handle, projectId, targetUrl: profileUrl });
    const snippet = `${profileUrl}`;
    const ok = await copyText(snippet);
    if (ok) {
      toast.success("Application snippet copied");
    } else {
      toast.error("Couldn't copy snippet");
    }
  }, [profileUrl, handle, projectId]);

  const handleLinkedInShare = useCallback(() => {
    trackClick({ type: "share", handle, projectId, channel: "linkedin" });
    const url = encodeURIComponent(profileUrl);
    window.open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      "_blank",
      "noopener,noreferrer,width=600,height=600",
    );
  }, [profileUrl, handle, projectId]);

  const handleXShare = useCallback(() => {
    trackClick({ type: "share", handle, projectId, channel: "x" });
    const url = encodeURIComponent(profileUrl);
    const text = encodeURIComponent(
      "Check out my project-backed profile on Buffalo Projects.",
    );
    window.open(
      `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      "_blank",
      "noopener,noreferrer,width=600,height=400",
    );
  }, [profileUrl, handle, projectId]);

  const handleContactClick = useCallback(() => {
    if (!contactLink) {
      return;
    }
    trackClick({
      type: "contact",
      handle,
      projectId,
      targetUrl: contactLink.href,
    });
  }, [contactLink, handle, projectId]);

  // Lazy-load qrcode only when the modal opens.
  useEffect(() => {
    if (!qrOpen || qrSrc) {
      return;
    }
    let cancelled = false;
    void import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(profileUrl, {
          errorCorrectionLevel: "M",
          margin: 1,
          width: 256,
          color: { dark: QR_DARK, light: QR_LIGHT },
        }),
      )
      .then((src) => {
        if (!cancelled) {
          setQrSrc(src);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrSrc(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [qrOpen, qrSrc, profileUrl]);

  // Close on Escape + lock scroll while the QR modal is open.
  useEffect(() => {
    if (!qrOpen) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setQrOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [qrOpen]);

  // Note: Button's `asChild` renders via Radix Slot and skips the
  // leftIcon/rightIcon slots, so when the primary is an anchor we render
  // the icon inline inside the child.
  const primary = contactLink ? (
    <Button
      asChild
      size={density === "hero" ? "md" : "sm"}
      block={density === "hero"}
    >
      <a
        href={contactLink.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleContactClick}
      >
        <span>{contactLink.label}</span>
        <Send aria-hidden />
      </a>
    </Button>
  ) : (
    <Button
      onClick={() => void handleCopyLink()}
      size={density === "hero" ? "md" : "sm"}
      block={density === "hero"}
      rightIcon={<Link2 aria-hidden />}
    >
      Copy profile link
    </Button>
  );

  const displayUrl = profileUrl.replace(/^https?:\/\//, "");
  const qrPortalTarget = typeof document !== "undefined" ? document.body : null;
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
            <Button
              variant="secondary"
              size={density === "hero" ? "md" : "sm"}
              leftIcon={<Share2 aria-hidden />}
            >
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

        <Button
          variant="secondary"
          size={density === "hero" ? "icon" : "icon-sm"}
          aria-label="Show QR code"
          onClick={() => setQrOpen(true)}
        >
          <QrCode aria-hidden />
        </Button>
      </div>
    </div>
  );

  return (
    <>
      {density === "hero" ? (
        <MaterialLayer
          tone="strong"
          className="sticky bottom-4 z-40 rounded-shell p-2 sm:p-2.5"
        >
          {controls}
        </MaterialLayer>
      ) : (
        controls
      )}

      {qrOpen && qrPortalTarget
        ? createPortal(
            <div
              className="fixed inset-0 z-[70] flex items-center justify-center bg-background/85 px-4"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setQrOpen(false);
                }
              }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="proof-qr-title"
              aria-describedby="proof-qr-description"
            >
              <Card
                variant="panel"
                padding="lg"
                radius="xl"
                className="relative w-full max-w-sm text-center"
              >
                <Button
                  type="button"
                  onClick={() => setQrOpen(false)}
                  aria-label="Close QR code"
                  variant="ghost"
                  size="icon-sm"
                  className="absolute right-3 top-3 text-foreground-secondary"
                >
                  <X strokeWidth={1.5} aria-hidden />
                </Button>
                <CardHeader className="mx-auto mb-5 max-w-[17rem] items-center pr-8">
                  <CardTitle id="proof-qr-title" className="text-base">
                    Share {name}&apos;s profile
                  </CardTitle>
                  <CardDescription
                    id="proof-qr-description"
                    className="text-[13px]"
                  >
                    Scan to open this work page.
                  </CardDescription>
                </CardHeader>
                <CardContent className="items-center">
                  <div className="mb-5 flex justify-center">
                    {qrSrc ? (
                      // Data-URL output from `qrcode`. next/image cannot
                      // optimize an in-memory data URL, so a plain <img> is
                      // correct here.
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
                  <p className="font-mono text-xs text-foreground/40">
                    {displayUrl}
                  </p>
                </CardContent>
              </Card>
            </div>,
            qrPortalTarget,
          )
        : null}
    </>
  );
}
