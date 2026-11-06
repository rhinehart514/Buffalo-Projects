"use client";

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import styles from "../Organizations.module.css";

import { EmailVerificationPrompt } from "@/components/auth/EmailVerificationPrompt";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { getIdToken } from "@/lib/http/getIdToken";
import { useAuthStore } from "@/stores/authStore";

export function AddOrganization() {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const initialize = useAuthStore((s) => s.initialize);
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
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
    setPending(true);
    setError("");
    setExistingHref("");
    try {
      const token = await getIdToken();
      if (!token) {
        setError("Your session expired. Sign in again before submitting.");
        return;
      }
      const response = await fetch("/api/organizations/requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, website, reason }),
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
            : "Your request could not be saved. Try again.",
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
        "Your request could not be saved. Your details are still here; please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  const returnPath = `/organizations/add${name ? `?name=${encodeURIComponent(name)}` : ""}`;
  return (
    <article className={`${styles["page"]} bp-system`}>
      <div className={styles["requestPage"]}>
        <ButtonLink variant="ghost" href="/organizations#directory">
          ← Organizations
        </ButtonLink>
        {submitted ? (
          <section role="status" className={styles["requestBody"]}>
            <h1>Early access requested</h1>
            <p>
              We’ll review {name} and your connection to it. The organization is
              not public, and editing access has not been granted.
            </p>
            <p>
              Once approved, it will appear in your organizations. You can then
              prepare and publish its page.
            </p>
            <ButtonLink href="/manage/organizations">
              Your organizations →
            </ButtonLink>
          </section>
        ) : (
          <section className={styles["requestBody"]}>
            <h1>Register your organization</h1>
            <p>
              Organization management is in early access. Send your
              organization’s details for review. We’ll check for an existing
              page and confirm your connection before granting access.
            </p>
            {!initialized ? (
              <p role="status">Checking your account…</p>
            ) : !user ? (
              <div className={styles["requestForm"]}>
                <p>
                  Sign in to submit a request and track the organizations you
                  manage.
                </p>
                <ButtonLink
                  href={`/signin?redirect=${encodeURIComponent(returnPath)}`}
                >
                  Sign in to continue →
                </ButtonLink>
              </div>
            ) : !user.emailVerified ? (
              <EmailVerificationPrompt
                email={user.email}
                onVerified={() => window.location.reload()}
              />
            ) : (
              <form
                onSubmit={(event) => void submit(event)}
                className={styles["requestForm"]}
              >
                <Field.Root>
                  <Field.Label>Organization name</Field.Label>
                  <Input
                    required
                    minLength={2}
                    maxLength={240}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="organization"
                  />
                </Field.Root>
                <Field.Root>
                  <Field.Label>Organization website</Field.Label>
                  <Input
                    required
                    type="url"
                    maxLength={2000}
                    placeholder="https://example.org"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    autoComplete="url"
                  />
                </Field.Root>
                <Field.Root>
                  <Field.Label>Your connection to the organization</Field.Label>
                  <Textarea
                    required
                    minLength={10}
                    maxLength={1600}
                    rows={4}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                  <Field.Description>
                    Tell us your role and how we can confirm it.
                  </Field.Description>
                </Field.Root>
                {error ? <p role="alert">{error}</p> : null}
                {existingHref ? (
                  <ButtonLink variant="outline" href={existingHref}>
                    Open existing organization →
                  </ButtonLink>
                ) : null}
                <Button
                  type="submit"
                  status={pending ? "pending" : "idle"}
                  disabled={pending}
                >
                  Request early access
                </Button>
                <p className={styles["sourceNote"]}>
                  Submitting does not publish a page or grant editing access.
                </p>
              </form>
            )}
          </section>
        )}
      </div>
    </article>
  );
}
