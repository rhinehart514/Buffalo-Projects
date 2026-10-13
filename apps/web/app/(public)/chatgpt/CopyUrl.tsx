"use client";

import { useState } from "react";

import styles from "./ChatGPT.module.css";

import { Button } from "@/components/ui/Button";

export function CopyUrl({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={styles["copy"]}>
      <code>{value}</code>
      <Button type="button" onClick={() => void copy()} aria-live="polite">
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
