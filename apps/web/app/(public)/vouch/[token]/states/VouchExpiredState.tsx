"use client";

import { Link2Off } from "lucide-react";

import { Card, Shell } from "../VouchShell";

import { Button } from "@/components/ui-next";

export function VouchExpiredState() {
  return (
    <Shell>
      <Card>
        <div className="flex flex-col items-center gap-4 text-center">
          <Link2Off
            size={24}
            strokeWidth={1.5}
            className="text-foreground-tertiary"
            aria-hidden
          />
          <div className="flex flex-col gap-2">
            <h1 className="font-sans text-[18px] font-semibold text-foreground">
              This link has expired.
            </h1>
            <p className="max-w-sm text-[14px] leading-relaxed text-foreground-secondary">
              Vouch links are single-use. If you&rsquo;re trying to vouch for
              someone, ask them to send you a fresh link.
            </p>
          </div>
          <Button asChild variant="secondary">
            <a href="mailto:?subject=Your%20vouch%20link%20expired&body=Hey%20%E2%80%94%20the%20vouch%20link%20you%20sent%20me%20expired.%20Could%20you%20send%20a%20new%20one%3F">
              Tell them it expired
            </a>
          </Button>
        </div>
      </Card>
    </Shell>
  );
}
