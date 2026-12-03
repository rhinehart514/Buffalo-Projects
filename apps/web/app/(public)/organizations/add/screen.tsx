"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { z } from "zod";

import styles from "../OrganizationForms.module.css";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import { FormPage } from "@/components/patterns/FormPage";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { getIdToken } from "@/lib/http/getIdToken";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

interface Draft {
  readonly name: string;
  readonly website: string;
  readonly reason: string;
}

type Problems = Partial<Record<keyof Draft, string>>;

/** "example.org" becomes "https://example.org"; anything not http(s) is null. */
export function websiteUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const candidate = /^[a-z][a-z\d+.-]*:/iu.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    return ["http:", "https:"].includes(url.protocol) &&
      url.hostname.includes(".") &&
      !url.username &&
      !url.password
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

/** What is missing, said in plain words under each field. */
export function registerProblems(draft: Draft): Problems {
  const problems: Problems = {};
  if (draft.name.trim().length < 2) {
    problems.name = "Enter the organization’s name.";
  }
  if (!websiteUrl(draft.website)) {
    problems.website = draft.website.trim()
      ? "That doesn’t look like a website. Try something like example.org."
      : "Enter the organization’s website.";
  }
  if (draft.reason.trim().length < 10) {
    problems.reason = draft.reason.trim()
      ? "Say a little more, like your role and who can vouch for it."
      : "Say how you’re connected, so we can check it.";
  }
  return problems;
}

export function AddOrganization({
  aside = null,
}: {
  /** What a listed page shows, beside the form. */
  readonly aside?: ReactNode;
} = {}) {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const initialize = useAuthStore((s) => s.initialize);
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState("");
  const [existingHref, setExistingHref] = useState("");
  useEffect(() => {
    void initialize();
    setName(
      new URLSearchParams(window.location.search).get("name")?.slice(0, 240) ??
        "",
    );
  }, [initialize]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = registerProblems({ name, website, reason });
    setProblems(found);
    setError("");
    setExistingHref("");
    if (Object.keys(found).length > 0) {
      return;
    }
    setPending(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setError("You were signed out. Sign in again, then send this.");
        return;
      }
      const response = await fetch("/api/organizations/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          website: websiteUrl(website),
          reason: reason.trim(),
        }),
      });
      const data = z
        .object({
          ok: z.boolean().optional(),
          error: z.string().optional(),
          href: z.string().optional(),
        })
        .parse(await response.json());
      if (!response.ok || data.ok !== true) {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Your request didn’t send. Try again.",
        );
        if (
          typeof data.href === "string" &&
          data.href.startsWith("/organizations/")
        ) {
          setExistingHref(data.href);
        }
        return;
      }
      setSubmitted(true);
    } catch {
      setError(
        "Your request didn’t send. Everything you typed is still here; try again.",
      );
    } finally {
      setPending(false);
    }
  }

  const returnPath = `/organizations/add${name ? `?name=${encodeURIComponent(name)}` : ""}`;
  return (
    <FormPage variant="band" align="top" maxWidth={640}>
      <article className={cn(styles["page"], "bp-system")}>
        <div className={styles["shell"]}>
          <Link className={styles["back"]} href="/organizations#directory">
            <span aria-hidden="true">←</span> Organizations
          </Link>
          {submitted ? (
            <>
              <header className={styles["head"]}>
                <h1 className={styles["title"]}>Request sent</h1>
                <p className={styles["lede"]}>
                  We’ll check {name.trim()} and your connection to it.
                </p>
              </header>
              <section role="status" className={styles["plate"]}>
                <div className={styles["section"]}>
                  <h2>What happens next</h2>
                  <p>
                    Nothing is public yet, and nobody can edit it until we
                    approve it. Then its page goes up and your team opens, ready
                    to post roles and events.
                  </p>
                </div>
                <div className={styles["actions"]}>
                  <ButtonLink href="/organizations">
                    Back to organizations
                  </ButtonLink>
                </div>
              </section>
            </>
          ) : (
            <>
              <header className={styles["head"]}>
                <h1 className={styles["title"]}>Register an organization</h1>
                <p className={styles["lede"]}>
                  Add one that isn’t listed yet. We check every request before
                  anything goes public.
                </p>
              </header>
              {!initialized ? (
                <section className={styles["plate"]} aria-busy="true">
                  <p role="status">Checking your account…</p>
                </section>
              ) : !user ? (
                <section className={styles["plate"]}>
                  <div className={styles["section"]}>
                    <h2>Start with your email</h2>
                    <p>
                      We’ll send you a link. It brings you back here to fill in
                      three short details.
                    </p>
                  </div>
                  <EmailDoorField
                    returnTo={returnPath}
                    actionLabel="Continue with email"
                  />
                </section>
              ) : !user.emailVerified ? (
                <section className={styles["plate"]}>
                  <EmailVerificationPrompt
                    email={user.email}
                    onVerified={() => window.location.reload()}
                  />
                </section>
              ) : (
                <form
                  noValidate
                  onSubmit={(event) => void submit(event)}
                  className={styles["plate"]}
                >
                  <div className={styles["fields"]}>
                    <Field.Root className={styles["field"]}>
                      <Field.Label className={styles["label"]}>
                        Organization name
                      </Field.Label>
                      <Input
                        maxLength={240}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete="organization"
                        aria-invalid={problems.name ? true : undefined}
                        aria-describedby={
                          problems.name ? "add-name-problem" : undefined
                        }
                      />
                      {problems.name ? (
                        <p id="add-name-problem" className={styles["problem"]}>
                          {problems.name}
                        </p>
                      ) : null}
                    </Field.Root>
                    <Field.Root className={styles["field"]}>
                      <Field.Label className={styles["label"]}>
                        Website
                      </Field.Label>
                      <Input
                        inputMode="url"
                        maxLength={2000}
                        placeholder="example.org"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        autoComplete="url"
                        aria-invalid={problems.website ? true : undefined}
                        aria-describedby={
                          problems.website ? "add-website-problem" : undefined
                        }
                      />
                      {problems.website ? (
                        <p
                          id="add-website-problem"
                          className={styles["problem"]}
                        >
                          {problems.website}
                        </p>
                      ) : null}
                    </Field.Root>
                    <Field.Root className={styles["field"]}>
                      <Field.Label className={styles["label"]}>
                        How you’re connected
                      </Field.Label>
                      <Textarea
                        maxLength={1600}
                        rows={4}
                        placeholder="Your role there, and who can confirm it"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        aria-invalid={problems.reason ? true : undefined}
                        aria-describedby={
                          problems.reason ? "add-reason-problem" : undefined
                        }
                      />
                      {problems.reason ? (
                        <p
                          id="add-reason-problem"
                          className={styles["problem"]}
                        >
                          {problems.reason}
                        </p>
                      ) : null}
                    </Field.Root>
                  </div>
                  {error ? (
                    <div className={styles["alert"]} role="alert">
                      <span>{error}</span>
                      {existingHref ? (
                        <Link
                          className={styles["textLink"]}
                          href={existingHref}
                        >
                          Open its page <span aria-hidden="true">→</span>
                        </Link>
                      ) : null}
                    </div>
                  ) : null}
                  <div className={styles["foot"]}>
                    <p className={styles["promise"]}>
                      Sending doesn’t publish anything.
                    </p>
                    <Button
                      type="submit"
                      status={pending ? "pending" : "idle"}
                      disabled={pending}
                    >
                      Send request
                    </Button>
                  </div>
                </form>
              )}
            </>
          )}
          {aside}
        </div>
      </article>
    </FormPage>
  );
}
