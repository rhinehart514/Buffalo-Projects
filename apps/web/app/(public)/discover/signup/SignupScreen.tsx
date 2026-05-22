"use client";

import { CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
  FilterGroup,
  Input,
  Textarea,
} from "@/components/ui-next";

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
  const [orgType, setOrgType] = useState("recruiter");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (submitted) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-background px-6 py-16">
        <Card
          variant="panel"
          radius="xl"
          padding="xl"
          className="mx-auto max-w-[620px] text-center"
        >
          <CardHeader>
            <CheckCircle2
              size={34}
              strokeWidth={1.7}
              className="mx-auto text-success"
            />
            <CardTitle className="mt-5 text-[30px]">
              Discovery access request received.
            </CardTitle>
            <CardDescription className="mx-auto max-w-[52ch] text-[15px] leading-7">
              Your API key is shown once. Keep it for workspace access, saved
              searches, contact requests, and MCP setup.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Card
              variant="minimal"
              radius="md"
              padding="md"
              className="text-left"
            >
              <CardMeta>API key</CardMeta>
              <code className="mt-2 block break-all text-[13px] text-foreground">
                {apiKey}
              </code>
            </Card>
          </CardContent>
          <CardFooter className="justify-center">
            <Button asChild>
              <Link href="/discover/workspace">Open workspace</Link>
            </Button>
          </CardFooter>
        </Card>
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
          <h1 className="mt-8 text-[42px] font-semibold leading-[1.05] tracking-normal text-foreground">
            Request organization discovery access.
          </h1>
          <p className="mt-5 text-[16px] leading-7 text-foreground-secondary">
            Buffalo keeps builder discovery consent-aware. Tell us who you are
            so builders can see legitimate organizations behind searches, saves,
            and contact requests.
          </p>
          <div className="mt-8 flex flex-col gap-4">
            {[
              {
                icon: ShieldCheck,
                title: "Verified org identity",
                body: "Domain and contact review before contact workflows unlock.",
              },
              {
                icon: KeyRound,
                title: "API and MCP ready",
                body: "Approved orgs can later use workspaces, API keys, and agent tools.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex gap-3">
                  <Icon
                    size={18}
                    strokeWidth={1.6}
                    className="mt-1 text-foreground"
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

        <Card variant="panel" radius="xl" padding="lg" className="self-start">
          <form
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
                  type: orgType || "other",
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
            <CardHeader>
              <CardMeta>Organization access</CardMeta>
              <CardTitle>Tell builders who is searching.</CardTitle>
              <CardDescription>
                This creates a consent-aware workspace for saved searches,
                shortlists, and contact requests.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                <Input
                  label="Your name"
                  name="contactName"
                  required
                  className="h-11"
                />
                <Input
                  label="Work email"
                  name="email"
                  required
                  type="email"
                  className="h-11"
                />
              </div>

              <Input
                label="Organization"
                name="name"
                required
                className="h-11"
              />

              <div>
                <p className="mb-2 text-sm font-medium text-foreground">
                  Organization type
                </p>
                <FilterGroup
                  options={ORG_TYPES}
                  value={orgType}
                  onValueChange={setOrgType}
                />
              </div>

              <Textarea
                label="What builders are you trying to find?"
                required
                rows={5}
                placeholder="Example: technical founders with live products, GitHub evidence, and early user traction."
              />
            </CardContent>

            <CardFooter className="justify-between gap-3">
              <p className="max-w-[34ch] text-[12px] leading-5 text-foreground-secondary">
                {error ??
                  "Access is reviewed before contact requests and API keys unlock."}
              </p>
              <Button type="submit" disabled={saving}>
                {saving ? "Creating..." : "Create account"}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}
