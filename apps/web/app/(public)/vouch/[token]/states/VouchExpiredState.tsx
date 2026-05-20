"use client";

import { Link2Off } from "lucide-react";

import { Card, Shell } from "../VouchShell";

export function VouchExpiredState() {
  return (
    <Shell>
      <Card>
        <div className="flex flex-col items-center text-center">
          <Link2Off
            size={24}
            strokeWidth={1.5}
            className="text-foreground-tertiary"
            aria-hidden
          />
          <h1 className="mt-4 font-sans text-[18px] font-semibold text-foreground">
            This link has expired.
          </h1>
          <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-foreground-secondary">
            Vouch links are single-use. If you&rsquo;re trying to vouch for
            someone, ask them to send you a fresh link.
          </p>
          <a
            href="mailto:?subject=Your%20vouch%20link%20expired&body=Hey%20%E2%80%94%20the%20vouch%20link%20you%20sent%20me%20expired.%20Could%20you%20send%20a%20new%20one%3F"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-xl border border-glass-border px-4 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
          >
            Tell them it expired
          </a>
        </div>
      </Card>
    </Shell>
  );
}
