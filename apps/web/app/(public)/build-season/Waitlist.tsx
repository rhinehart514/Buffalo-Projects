"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";

import styles from "./BuildSeason.module.css";
import { RocketMark } from "./RocketMark";

import type {
  BuildSeasonNotifyWhen,
  BuildSeasonPieceId,
} from "@/buildSeason/pieces";

type Role = "builder" | "organization";

const failureSchema = z.object({ error: z.string().optional() });
type Status = "idle" | "pending" | "success";

export function useSignup() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function submit(
    event: FormEvent<HTMLFormElement>,
    role: Role,
    notify?: { piece: BuildSeasonPieceId; when: BuildSeasonNotifyWhen },
  ) {
    event.preventDefault();
    if (status === "pending") {
      return false;
    }
    setStatus("pending");
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/build-season", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          email: data.get("email"),
          role,
          consent: true,
          website: data.get("website") ?? "",
          // Left out of the JSON when there is none.
          notify,
        }),
      });
      if (!response.ok) {
        const body = failureSchema.safeParse(
          await response.json().catch(() => null),
        );
        throw new Error(body.data?.error ?? "Something went wrong. Try again.");
      }
      setStatus("success");
      return true;
    } catch (failure) {
      setStatus("idle");
      setError(
        failure instanceof Error ? failure.message : "Something went wrong.",
      );
      return false;
    }
  }

  return { status, error, submit };
}

export function Honeypot() {
  return (
    <input
      className="sr-only"
      tabIndex={-1}
      autoComplete="off"
      aria-hidden
      name="website"
    />
  );
}

/** The one-line form in the hero bar, for people; organizations scroll. */
export function BarSignup() {
  const id = useId();
  const { status, error, submit } = useSignup();

  if (status === "success") {
    return (
      <p className={styles["barDone"]} role="status">
        You&rsquo;re on the list. We&rsquo;ll email you when something ships.
      </p>
    );
  }

  return (
    <form
      className={styles["barForm"]}
      onSubmit={(event) => void submit(event, "builder")}
    >
      <label className="sr-only" htmlFor={id}>
        Email
      </label>
      <input
        id={id}
        className={styles["input"]}
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@email.com"
      />
      <Honeypot />
      <button
        type="submit"
        className={styles["button"]}
        aria-busy={status === "pending"}
      >
        {status === "pending" ? "Adding you…" : "Get updates"}
      </button>
      {error ? (
        <p role="alert" className={styles["error"]}>
          {error}
        </p>
      ) : null}
    </form>
  );
}

/** The full form at the end of the page; a member card flips in on success. */
export function ListSignup() {
  const id = useId();
  const [role, setRole] = useState<Role>("builder");
  const { status, error, submit } = useSignup();

  if (status === "success") {
    return (
      <div className={styles["joined"]} role="status">
        <div className={styles["memberCard"]}>
          <div className={styles["memberTop"]}>
            <span>{role === "builder" ? "MEMBER" : "ORGANIZATION"}</span>
            <RocketMark className={styles["memberRocket"]} />
          </div>
          <p className={styles["memberTitle"]}>You&rsquo;re on the list.</p>
          <div className={styles["memberMeta"]}>
            <span>BUILD SEASON 2027</span>
            <span>YOU HEAR FIRST</span>
          </div>
        </div>
        <p className={styles["joinedLine"]}>
          {role === "builder"
            ? "We'll email you when the next piece ships."
            : "We'll email you when the next report is out."}
        </p>
      </div>
    );
  }

  return (
    <form
      className={styles["listForm"]}
      onSubmit={(event) => void submit(event, role)}
    >
      <div className={styles["roles"]} role="radiogroup" aria-label="I am">
        {(
          [
            ["builder", "For me"],
            ["organization", "For my organization"],
          ] as const
        ).map(([value, text]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={role === value}
            className={styles["role"]}
            onClick={() => setRole(value)}
          >
            {text}
          </button>
        ))}
      </div>
      <div className={styles["listRow"]}>
        <label className="sr-only" htmlFor={id}>
          Email
        </label>
        <input
          id={id}
          className={styles["input"]}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@email.com"
        />
        <Honeypot />
        <button
          type="submit"
          className={styles["button"]}
          aria-busy={status === "pending"}
        >
          {status === "pending" ? "Adding you…" : "Get updates"}
        </button>
      </div>
      <p className={styles["fine"]}>
        We&rsquo;ll only email you about what Buffalo Projects ships next.
      </p>
      {error ? (
        <p role="alert" className={styles["error"]}>
          {error}
        </p>
      ) : null}
    </form>
  );
}
