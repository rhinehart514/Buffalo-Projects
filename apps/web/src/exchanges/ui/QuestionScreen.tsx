"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { z } from "zod";

import styles from "./LinkSheet.module.css";

import { FormPage } from "@/components/patterns/FormPage";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Plate } from "@/components/ui/Plate";
import { Textarea } from "@/components/ui/Textarea";

const ownerSchema = z.object({ name: z.string() });
const askedSchema = z.object({ url: z.string().url() });
const refusalSchema = z.object({ error: z.string() });
const fieldsSchema = z.object({ from: z.string(), question: z.string() });

type Load =
  | { status: "loading" }
  | { status: "gone" }
  | { status: "ready"; name: string }
  | { status: "asked"; name: string; url: string };

/**
 * /q/:token: put one question to a person. The asker needs no account and gets
 * a link of their own to come back to for the answer.
 */
export function QuestionScreen({ token }: { token: string }) {
  const id = useId();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const endpoint = `/api/questions/${encodeURIComponent(token)}`;

  useEffect(() => {
    let live = true;
    fetch(endpoint, { cache: "no-store" })
      .then(async (response) =>
        response.ok ? ownerSchema.parse(await response.json()) : null,
      )
      .then(
        (owner) =>
          live &&
          setLoad(
            owner ? { status: "ready", name: owner.name } : { status: "gone" },
          ),
        () => live && setLoad({ status: "gone" }),
      );
    return () => {
      live = false;
    };
  }, [endpoint]);

  if (load.status === "loading" || load.status === "gone") {
    return (
      <FormPage width="narrow">
        {load.status === "loading" ? (
          <p aria-busy="true">Opening…</p>
        ) : (
          <p role="alert">This link no longer works. Ask them for a new one.</p>
        )}
      </FormPage>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (load.status !== "ready") {
      return;
    }
    const fields = fieldsSchema.parse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(fields),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const refused = refusalSchema.safeParse(body);
        setProblem(
          refused.success ? refused.data.error : "That didn’t go through.",
        );
        return;
      }
      setLoad({
        status: "asked",
        name: load.name,
        url: askedSchema.parse(body).url,
      });
    } catch {
      setProblem("That didn’t go through. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormPage>
      <Plate variant="floating" as="section" className={styles["sheet"]}>
        <p className={styles["label"]}>A question for {load.name}</p>
        {load.status === "asked" ? (
          <>
            <h1 className={styles["subject"]}>Asked.</h1>
            <div className={styles["act"]}>
              <p>
                Keep this link. {load.name}’s answer appears there, with the
                date and what it rests on.
              </p>
              <Input
                readOnly
                value={load.url}
                aria-label="Your link to the answer"
                onFocus={(event) => event.currentTarget.select()}
              />
            </div>
          </>
        ) : (
          <>
            <h1 className={styles["subject"]}>What do you want to know?</h1>
            <form
              className={styles["act"]}
              onSubmit={(event) => void submit(event)}
            >
              <label className={styles["field"]} htmlFor={`${id}-from`}>
                <span className={styles["label"]}>Who’s asking</span>
                <Input
                  id={`${id}-from`}
                  name="from"
                  required
                  maxLength={160}
                  placeholder="Your name, or your company’s"
                />
              </label>
              <label className={styles["field"]} htmlFor={`${id}-question`}>
                <span className={styles["label"]}>Your question</span>
                <Textarea
                  id={`${id}-question`}
                  name="question"
                  required
                  rows={3}
                  maxLength={300}
                />
              </label>
              <div className={styles["actions"]}>
                <Button type="submit" size="lg" disabled={busy}>
                  Ask
                </Button>
              </div>
              {problem ? <p role="alert">{problem}</p> : null}
            </form>
          </>
        )}
        <p className={styles["foot"]}>
          Sent through Buffalo Projects. You don’t need an account. {load.name}{" "}
          sees your name and your question, and decides what to answer.
        </p>
      </Plate>
    </FormPage>
  );
}
