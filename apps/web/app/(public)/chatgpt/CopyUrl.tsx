"use client";

import styles from "./ChatGPT.module.css";

import { useClipboard } from "@/components/common/useClipboard";
import { Button } from "@/components/ui/Button";

export function CopyUrl({ value }: { value: string }) {
  const { copied, copy } = useClipboard();

  return (
    <div className={styles["copy"]}>
      <code>{value}</code>
      <Button
        type="button"
        widest="Copied"
        onClick={() => void copy(value)}
        aria-live="polite"
      >
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
