"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";

import styles from "./BuildSeason.module.css";
import { RocketMark } from "./RocketMark";

type Role = "builder" | "organization";

const failureSchema = z.object({ error: z.string().optional() });
type Status = "idle" | "pending" | "success";

function useSignup() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>, role: Role) {
    event.preventDefault();
    if (status === "pending") {
      return;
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
        }),
      });
      if (!response.ok) {
        const body = failureSchema.safeParse(
          await response.json().catch(() => null),
        );
        throw new Error(body.data?.error ?? "Something went wrong. Try again.");
      }
      setStatus("success");
    } catch (failure) {
      setStatus("idle");
      setError(
        failure instanceof Error ? failure.message : "Something went wrong.",
      );
    }
  }

  return { status, error, submit };
}

function Honeypot() {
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

/** The one-line form in the hero bar. Builders only; organizations scroll. */
export function BarSignup() {
  const id = useId();
  const { status, error, submit } = useSignup();

  if (status === "success") {
    return (
      <p className={styles["barDone"]} role="status">
        You&rsquo;re on the list. Details in spring.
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
        {status === "pending" ? "Adding you…" : "Get on the list"}
      </button>
      {error ? (
        <p role="alert" className={styles["error"]}>
          {error}
        </p>
      ) : null}
    </form>
  );
}

/** The full form at the end of the page; the builder's card flips in on success. */
export function ListSignup() {
  const id = useId();
  const [role, setRole] = useState<Role>("builder");
  const { status, error, submit } = useSignup();

  if (status === "success") {
    return (
      <div className={styles["joined"]} role="status">
        <div className={styles["memberCard"]}>
          <div className={styles["memberTop"]}>
            <span>{role === "builder" ? "BUILDER" : "ORGANIZATION"}</span>
            <RocketMark className={styles["memberRocket"]} />
          </div>
          <p className={styles["memberTitle"]}>You&rsquo;re on the list.</p>
          <div className={styles["memberMeta"]}>
            <span>BUILD SEASON 2027</span>
            <span>DETAILS IN SPRING</span>
          </div>
        </div>
        <p className={styles["joinedLine"]}>
          {role === "builder"
            ? "We'll email you when projects, pay and dates are out."
            : "We'll be in touch about your list before the season starts."}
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
            ["builder", "I build things"],
            ["organization", "We have work"],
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
          {status === "pending"
            ? "Adding you…"
            : role === "builder"
              ? "Get on the list"
              : "Send us your list"}
        </button>
      </div>
      <p className={styles["fine"]}>
        We&rsquo;ll only email you about Build Season.
      </p>
      {error ? (
        <p role="alert" className={styles["error"]}>
          {error}
        </p>
      ) : null}
    </form>
  );
}
