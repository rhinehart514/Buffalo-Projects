"use client";

import { Bookmark, Send } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui-next";

function getStoredApiKey(): string {
  return window.localStorage.getItem("buffalo_discover_api_key") ?? "";
}

export function DiscoveryProfileActions({
  builderId,
  builderName,
}: {
  builderId: string;
  builderName: string;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(
    `Hi ${builderName}, I saw your Buffalo Projects proof page and would love to connect.`,
  );
  const [status, setStatus] = useState<string | null>(null);

  const saveBuilder = async () => {
    const apiKey = getStoredApiKey();
    if (!apiKey) {
      setStatus("Create a discovery org account before saving builders.");
      return;
    }
    const res = await fetch("/api/discover/org/builders", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ builderId }),
    });
    setStatus(res.ok ? "Builder saved." : "Could not save builder.");
  };

  const sendRequest = async () => {
    const apiKey = getStoredApiKey();
    if (!apiKey) {
      setStatus(
        "Create a discovery org account before sending contact requests.",
      );
      return;
    }
    const res = await fetch("/api/discover/contact", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ builderId, message }),
    });
    if (res.ok) {
      setStatus("Contact request sent.");
      setOpen(false);
    } else {
      setStatus("Could not send contact request.");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="secondary"
          leftIcon={<Bookmark size={16} />}
          onClick={() => void saveBuilder()}
        >
          Save
        </Button>
        <Button
          type="button"
          leftIcon={<Send size={16} />}
          onClick={() => setOpen((value) => !value)}
        >
          Contact {builderName.split(" ")[0] ?? "builder"}
        </Button>
      </div>
      {open && (
        <div className="rounded-panel border border-divider bg-background p-4">
          <label className="text-[13px] font-medium text-foreground-secondary">
            Message
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={5}
              className="mt-2 w-full resize-none rounded-input border border-glass-border bg-background px-3 py-3 text-[14px] text-foreground outline-none focus:border-primary/40"
            />
          </label>
          <div className="mt-3 flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={() => void sendRequest()}>
              Send request
            </Button>
          </div>
        </div>
      )}
      {status && (
        <p className="text-[13px] text-foreground-secondary">{status}</p>
      )}
    </div>
  );
}
