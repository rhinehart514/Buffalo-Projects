"use client";

import { Bookmark, Send } from "lucide-react";
import { useState } from "react";

import {
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Textarea,
} from "@/components/ui-next";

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
    `Hi ${builderName}, I saw your work on Buffalo Projects and would love to connect.`,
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
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="secondary"
          leftIcon={<Bookmark />}
          onClick={() => void saveBuilder()}
        >
          Save
        </Button>
        <Button
          type="button"
          leftIcon={<Send />}
          onClick={() => setOpen((value) => !value)}
        >
          Contact {builderName.split(" ")[0] ?? "builder"}
        </Button>
      </div>
      {open && (
        <Card variant="note" padding="sm">
          <CardHeader className="mb-3">
            <CardTitle className="text-sm">Contact request</CardTitle>
            <CardDescription>
              Send a concise note with enough context for the builder to decide.
            </CardDescription>
          </CardHeader>
          <Textarea
            label="Message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={5}
          />
          <CardFooter className="mt-3 justify-end">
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
          </CardFooter>
        </Card>
      )}
      {status && (
        <CardDescription role="status" aria-live="polite" className="text-xs">
          {status}
        </CardDescription>
      )}
    </div>
  );
}
