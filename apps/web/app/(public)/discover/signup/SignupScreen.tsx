"use client";

import { CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui-next";

const ORG_TYPES = [
  { label: "Recruiter", value: "recruiter" },
  { label: "Accelerator", value: "accelerator" },
  { label: "Investor", value: "investor" },
  { label: "Grant program", value: "grant" },
  { label: "Mentor", value: "mentor" },
  { label: "Other", value: "other" },
];

function formString(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export function DiscoverSignupScreen() {
  const [submitted, setSubmitted] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (submitted) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-background px-6 py-16">
        <div className="mx-auto max-w-[620px] rounded-[24px] border border-glass-border bg-glass-fill p-8 text-center">
          <CheckCircle2
            size={34}
            strokeWidth={1.7}
            className="mx-auto text-success"
          />
          <h1 className="mt-5 text-[30px] font-semibold tracking-[-0.02em] text-foreground">
            Discovery access request received.
          </h1>
          <p className="mt-3 text-[15px] leading-7 text-foreground-secondary">
            Your API key is shown once. Keep it for dashboard access, saved
            searches, contact requests, and MCP setup.
          </p>
          <div className="mt-5 rounded-panel border border-divider bg-background p-3 text-left">
            <p className="text-[12px] font-medium text-foreground-secondary">
              API key
            </p>
            <code className="mt-1 block break-all text-[13px] text-foreground">
              {apiKey}
            </code>
          </div>
          <Button asChild className="mt-7">
            <Link href="/discover/dashboard">Open dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      <div className="mx-auto grid max-w-[1040px] gap-8 px-6 py-12 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="pt-4">
          <Link
            href="/discover"
            className="text-[13px] font-medium text-foreground-secondary hover:text-foreground"
          >
            Back to discovery
          </Link>
          <h1 className="mt-8 text-[42px] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground">
            Request organization discovery access.
          </h1>
          <p className="mt-5 text-[16px] leading-7 text-foreground-secondary">
            Buffalo keeps builder discovery consent-aware. Tell us who you are
            so builders can see legitimate organizations behind searches, saves,
            and contact requests.
          </p>
          <div className="mt-8 space-y-4">
            {[
              {
                icon: ShieldCheck,
                title: "Verified org identity",
                body: "Domain and contact review before contact workflows unlock.",
              },
              {
                icon: KeyRound,
                title: "API and MCP ready",
                body: "Approved orgs can later use dashboards, API keys, and agent tools.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex gap-3">
                  <Icon
                    size={18}
                    strokeWidth={1.6}
                    className="mt-1 text-primary"
                  />
                  <div>
                    <p className="text-[14px] font-semibold text-foreground">
                      {item.title}
                    </p>
                    <p className="mt-1 text-[13px] leading-6 text-foreground-secondary">
                      {item.body}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <form
          className="rounded-[24px] border border-glass-border bg-glass-fill p-6 backdrop-blur-2xl"
          onSubmit={(event) => {
            event.preventDefault();
            setSaving(true);
            setError(null);
            const form = new FormData(event.currentTarget);
            void fetch("/api/discover/org/signup", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contactName: formString(form, "contactName"),
                email: formString(form, "email"),
                name: formString(form, "name"),
                type: formString(form, "type") || "other",
              }),
            })
              .then(async (res) => {
                if (!res.ok) {
                  throw new Error("Signup failed");
                }
                return (await res.json()) as { apiKey: string };
              })
              .then((data) => {
                window.localStorage.setItem(
                  "buffalo_discover_api_key",
                  data.apiKey,
                );
                setApiKey(data.apiKey);
                setSubmitted(true);
              })
              .catch(() => setError("Could not create access right now."))
              .finally(() => setSaving(false));
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-[13px] font-medium text-foreground-secondary">
                Your name
              </span>
              <input
                name="contactName"
                required
                className="h-11 w-full rounded-input border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none focus:border-primary/40"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-[13px] font-medium text-foreground-secondary">
                Work email
              </span>
              <input
                name="email"
                required
                type="email"
                className="h-11 w-full rounded-input border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none focus:border-primary/40"
              />
            </label>
          </div>

          <label className="mt-4 block space-y-1.5">
            <span className="text-[13px] font-medium text-foreground-secondary">
              Organization
            </span>
            <input
              name="name"
              required
              className="h-11 w-full rounded-input border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none focus:border-primary/40"
            />
          </label>

          <label className="mt-4 block space-y-1.5">
            <span className="text-[13px] font-medium text-foreground-secondary">
              Organization type
            </span>
            <select
              name="type"
              required
              className="h-11 w-full rounded-input border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none focus:border-primary/40"
              defaultValue=""
            >
              <option value="" disabled>
                Select type
              </option>
              {ORG_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </label>

          <label className="mt-4 block space-y-1.5">
            <span className="text-[13px] font-medium text-foreground-secondary">
              What builders are you trying to find?
            </span>
            <textarea
              required
              rows={5}
              className="w-full resize-none rounded-input border border-glass-border bg-background px-3 py-3 text-[14px] text-foreground outline-none focus:border-primary/40"
              placeholder="Example: technical founders with live products, GitHub evidence, and early user traction."
            />
          </label>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12px] leading-5 text-foreground-secondary">
              {error ??
                "Access is reviewed before contact requests and API keys unlock."}
            </p>
            <Button type="submit" disabled={saving}>
              {saving ? "Creating..." : "Create account"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
