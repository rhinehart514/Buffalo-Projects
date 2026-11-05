"use client";

import { useEffect, useState, type FormEvent } from "react";


import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { clientRequest } from "@/lib/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";

export function JoinCohort({
  cohortId,
  slug,
}: {
  cohortId: string;
  slug: string;
}) {
  const user = useAuthStore((state) => state.user);
  const [isMember, setIsMember] = useState(false);
  const [name, setName] = useState("");
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!user) {
      return;
    }
    let active = true;
    void clientRequest<{ data: Array<{ cohort: { id: string } }> }>(
      "/api/manage/cohorts",
    )
      .then((result) => {
        if (active) {
          setIsMember(result.data.some((item) => item.cohort.id === cohortId));
        }
      })
      .catch(() => {
        /* Join requests remain available if the membership summary cannot load. */
      });
    void clientRequest<{ data: { name: string; question: string } | null }>(
      `/api/manage/cohorts/${cohortId}/requests?mine=1`,
    )
      .then((result) => {
        if (active && result.data) {
          setName(result.data.name);
          setQuestion(result.data.question);
          setSaved(true);
        }
      })
      .catch(() => {
        /* The form remains available for a first request. */
      });
    return () => {
      active = false;
    };
  }, [cohortId, user]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await clientRequest(`/api/manage/cohorts/${cohortId}/requests`, {
        method: "POST",
        body: JSON.stringify({ name, question }),
      });
      setFailed(false);
      setSaved(true);
      setNotice(
        "Your request is with the host. Participation begins when you accept an invitation.",
      );
    } catch (cause) {
      setFailed(true);
      setNotice(
        cause instanceof Error ? cause.message : "Unable to request a place.",
      );
    } finally {
      setPending(false);
    }
  }
  if (isMember) {
    return (
      <div className="my-8">
        <ButtonLink href={`/manage/cohorts/${cohortId}`}>
          Open your cohort
        </ButtonLink>
      </div>
    );
  }
  return (
    <section className="mt-8 max-w-2xl" aria-labelledby="join-cohort-heading">
      <h2 id="join-cohort-heading" className="text-2xl font-semibold">
        Ask to join
      </h2>
      <p className="mt-3">
        Tell the host what you want to move forward. Your request and verified
        email are visible to the convener.
      </p>
      {!user ? (
        <ButtonLink
          variant="primary"
          className="mt-3"
          href={`/signin?redirect=${encodeURIComponent(`/cohorts/${slug}`)}`}
        >
          Sign in to request a place
        </ButtonLink>
      ) : null}
      {user ? (
        <form
          onSubmit={(event) => void submit(event)}
          className="mt-4 grid gap-4"
        >
          <Field.Root>
            <Field.Label>Your name</Field.Label>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={120}
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>What would you bring to this group?</Field.Label>
            <Textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={2000}
              required
              rows={3}
            />
          </Field.Root>
          {notice ? (
            <Alert variant={failed ? "destructive" : "success"}>{notice}</Alert>
          ) : null}
          <Button type="submit" status={pending ? "pending" : undefined}>
            {saved ? "Update my request" : "Request a place"}
          </Button>
        </form>
      ) : null}
      {saved ? (
        <Button
          variant="link"
          className="mt-4"
          onClick={() => {
            void clientRequest(`/api/manage/cohorts/${cohortId}/requests`, {
              method: "DELETE",
            })
              .then(() => {
                setFailed(false);
                setSaved(false);
                setNotice("Request withdrawn.");
              })
              .catch((cause: Error) => setNotice(cause.message));
          }}
        >
          Withdraw my request
        </Button>
      ) : null}
    </section>
  );
}
