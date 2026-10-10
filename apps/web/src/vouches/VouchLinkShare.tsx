"use client";

import { useEffect, useState } from "react";

import { formatVouchDate } from "./ownerVouchApi";
import styles from "./Vouches.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Copy, Share2 } from "@/icons";
import { copyText, useQrCodeDataUrl } from "@/lib/shareLink";

/**
 * One fresh vouch link, ready to hand over in person: a QR code to scan, the
 * link to copy, and the device share sheet when the browser has one.
 */
export function VouchLinkShare({
  url,
  expiresAt,
  projectTitle,
}: {
  url: string;
  expiresAt: string;
  projectTitle: string;
}) {
  const qrSrc = useQrCodeDataUrl(url, true);
  const [notice, setNotice] = useState("");
  // Read after mount so server and first client render agree.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    setCanShare("share" in navigator);
  }, []);

  const copy = async () => {
    setNotice(
      (await copyText(url))
        ? "Link copied."
        : "Couldn’t copy. Select the link and copy it.",
    );
  };

  const share = async () => {
    try {
      await navigator.share({
        title: `Vouch for ${projectTitle}`,
        text: `You saw me build ${projectTitle}. Would you vouch for it?`,
        url,
      });
    } catch {
      // Dismissing the share sheet is not an error worth showing.
    }
  };

  return (
    <div className={styles["share"]}>
      <p className={styles["hint"]}>
        Hand your phone to someone who saw you build it, or send them the link.
      </p>
      <div className={styles["qr"]}>
        {qrSrc ? (
          // A data URL from `qrcode`; next/image cannot optimize it.
          <img
            src={qrSrc}
            alt={`QR code for the vouch link for ${projectTitle}`}
            width={192}
            height={192}
          />
        ) : (
          <span role="status">Making the QR code…</span>
        )}
      </div>
      <label className={styles["label"]} htmlFor="vouch-link-url">
        Vouch link
      </label>
      <Input
        id="vouch-link-url"
        className={styles["field"]}
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
      />
      <div className={styles["actions"]}>
        <Button type="button" size="sm" onClick={() => void copy()}>
          <Copy size={16} aria-hidden />
          Copy link
        </Button>
        {canShare ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void share()}
          >
            <Share2 size={16} aria-hidden />
            Share
          </Button>
        ) : null}
      </div>
      <p className={styles["meta"]}>
        Works once. Expires {formatVouchDate(expiresAt)}.
      </p>
      <p role="status" className={styles["meta"]}>
        {notice}
      </p>
    </div>
  );
}
