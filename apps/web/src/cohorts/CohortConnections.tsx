"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { getIdToken } from "@/lib/getIdToken";

export interface MyCohort {
  cohort: {
    id: string;
    name: string;
    lifecycle: string;
    nextMeeting: { startsAt: string } | null;
  };
  role: string;
}
export async function cohortFetch<T = Record<string, unknown>>(
  path: string,
  init?: RequestInit,
) {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Sign in to continue.");
  }
  const response = await fetch(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  const payload = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "Unable to save. Please try again.");
  }
  return payload;
}
export function YourCohorts() {
  const [items, setItems] = useState<MyCohort[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void cohortFetch<{ data: MyCohort[] }>("/api/manage/cohorts")
      .then((result: { data: MyCohort[] }) => {
        if (active) {
          setItems(result.data);
        }
      })
      .catch((cause: Error) => {
        if (active) {
          setError(cause.message);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <section
      className="my-8 border-y border-border py-6"
      aria-labelledby="your-cohorts-heading"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="your-cohorts-heading" className="text-lg font-semibold">
          Your cohorts
        </h2>
        <Link href="/manage/cohorts" className="underline underline-offset-4">
          Manage or start a group
        </Link>
      </div>
      {error ? (
        <Alert variant="destructive" className="mt-4">
          {error}
        </Alert>
      ) : items.length ? (
        <ul className="mt-4 divide-y divide-border">
          {items.map(({ cohort }) => (
            <li key={cohort.id} className="py-4">
              <Link
                className="font-medium underline underline-offset-4"
                href={`/manage/cohorts/${cohort.id}`}
              >
                {cohort.name}
              </Link>
              <p className="mt-1 text-sm text-foreground-secondary">
                {cohort.lifecycle}
                {cohort.nextMeeting &&
                Date.parse(cohort.nextMeeting.startsAt) > Date.now()
                  ? ` · Next session ${new Date(cohort.nextMeeting.startsAt).toLocaleString()}`
                  : " · Open the group to continue"}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-foreground-secondary">
          Your groups and upcoming sessions will appear here.
        </p>
      )}
    </section>
  );
}
