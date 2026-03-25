"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

import { getIdToken } from "@/lib/getIdToken";
import type { Builder } from "@/types/accelerator";

interface InlineSettingsProps {
  builder: Builder;
  onUpdate: (updates: Partial<Builder>) => void;
}

/**
 * Quick settings card on the dashboard.
 * Auto-saves on blur with debounce.
 */
export function InlineSettings({ builder, onUpdate }: InlineSettingsProps) {
  const [handle, setHandle] = useState(builder.handle);
  const [bio, setBio] = useState(builder.bio ?? "");
  const [oneLiner, setOneLiner] = useState(builder.oneLiner ?? "");
  const saveTimeout = useRef<ReturnType<typeof setTimeout>>();

  const saveField = useCallback(
    async (field: string, value: string) => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }

        const res = await fetch("/api/builder", {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ [field]: value }),
        });

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(data.error ?? `Failed to update ${field}`);
          return;
        }

        onUpdate({ [field]: value } as Partial<Builder>);
      } catch {
        toast.error(`Failed to save ${field}`);
      }
    },
    [onUpdate],
  );

  const handleBlur = (field: string, value: string) => {
    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }
    saveTimeout.current = setTimeout(() => {
      void saveField(field, value);
    }, 300);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-foreground">Quick Settings</p>
        <Link
          href="/dashboard/settings"
          className="text-[10px] text-primary/60 hover:text-primary transition-colors"
        >
          All settings →
        </Link>
      </div>

      {/* Handle */}
      <div className="space-y-1">
        <label
          htmlFor="inline-handle"
          className="text-[10px] text-muted-foreground uppercase"
        >
          Handle
        </label>
        <input
          id="inline-handle"
          type="text"
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          onBlur={() => handleBlur("handle", handle)}
          maxLength={30}
          className="w-full h-9 rounded-input border border-border bg-input px-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/30"
        />
        <p className="text-[10px] text-foreground/30">
          buffaloprojects.com/b/{handle}
        </p>
      </div>

      {/* One-liner */}
      <div className="space-y-1">
        <label
          htmlFor="inline-oneliner"
          className="text-[10px] text-muted-foreground uppercase"
        >
          One-liner
        </label>
        <input
          id="inline-oneliner"
          type="text"
          value={oneLiner}
          onChange={(e) => setOneLiner(e.target.value)}
          onBlur={() => handleBlur("oneLiner", oneLiner)}
          placeholder="What you're building in one sentence"
          maxLength={200}
          className="w-full h-9 rounded-input border border-border bg-input px-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/30"
        />
      </div>

      {/* Bio */}
      <div className="space-y-1">
        <label
          htmlFor="inline-bio"
          className="text-[10px] text-muted-foreground uppercase"
        >
          Bio
        </label>
        <textarea
          id="inline-bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          onBlur={() => handleBlur("bio", bio)}
          placeholder="Tell people about yourself"
          maxLength={500}
          rows={3}
          className="w-full rounded-input border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring focus:outline-none focus:ring-[3px] focus:ring-ring/30 resize-none"
        />
      </div>
    </div>
  );
}
