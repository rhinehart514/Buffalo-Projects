"use client";

import { useState } from "react";

import type { SpecimenState } from "./model";

import { Button, Input, SegmentedControl } from "@/components/ui";

type ProjectStatus = "active" | "paused" | "finished";

export function ProjectWorkSurface({ state }: { state: SpecimenState }) {
  const [status, setStatus] = useState<ProjectStatus>(
    state === "selected"
      ? "paused"
      : state === "success"
        ? "finished"
        : "active",
  );
  const [draft, setDraft] = useState("");
  const [updates, setUpdates] = useState(
    state === "empty"
      ? []
      : [
          state === "success"
            ? "Published source-date language beside every result."
            : "Collected the first source-backed Jobs requirements.",
        ],
  );
  const disabled = state === "disabled";

  return (
    <section data-slot="project-work-surface" className="grid gap-8">
      <header className="grid gap-4 border-b border-border pb-6 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="font-[family-name:var(--font-geist-mono)] text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
            Private Project / local opportunity index
          </p>
          <h2 className="mt-4 max-w-[15ch] text-[clamp(2.4rem,6vw,5.2rem)] font-semibold leading-[0.94] tracking-[-0.06em]">
            Make source conditions visible.
          </h2>
        </div>
        <SegmentedControl<ProjectStatus>
          aria-label="Project Status"
          value={status}
          onValueChange={setStatus}
          options={[
            { value: "active", label: "Active", disabled },
            { value: "paused", label: "Paused", disabled },
            { value: "finished", label: "Finished", disabled },
          ]}
        />
      </header>

      {state === "unavailable" ? (
        <p className="border-y border-border py-5 text-sm">
          This Project cannot be edited right now. Nothing has been changed.
        </p>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(220px,0.38fr)]">
          <div>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-semibold">Updates</h3>
              <span className="font-[family-name:var(--font-geist-mono)] text-[10px] uppercase text-foreground-secondary">
                {updates.length} recorded
              </span>
            </div>
            <ol className="m-0 list-none p-0">
              {updates.map((update, index) => (
                <li
                  key={`${update}-${index}`}
                  className="grid grid-cols-[42px_1fr] gap-3 border-b border-border py-4 text-[13px] leading-5"
                >
                  <span className="font-[family-name:var(--font-geist-mono)] text-[10px] text-foreground-secondary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{update}</span>
                </li>
              ))}
            </ol>
            {updates.length === 0 ? (
              <p className="border-b border-border py-8 text-sm text-foreground-secondary">
                No Updates yet. Record an attempt, change, or decision when it
                happens.
              </p>
            ) : null}
            <form
              className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
              onSubmit={(event) => {
                event.preventDefault();
                const next = draft.trim();
                if (!next) {
                  return;
                }
                setUpdates((current) => [...current, next]);
                setDraft("");
              }}
            >
              <Input
                label="What changed?"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="A concrete change, attempt, or decision"
                disabled={disabled}
                error={
                  state === "error"
                    ? "An Update needs a short description."
                    : undefined
                }
                className="rounded-none border-x-0 border-t-0 bg-transparent px-0 shadow-none"
              />
              <Button
                type="submit"
                disabled={!draft.trim() || state === "loading" || disabled}
                isLoading={state === "loading"}
                className="rounded-none"
              >
                Add Update
              </Button>
            </form>
          </div>

          <aside className="border-l-2 border-success pl-5">
            <p className="font-[family-name:var(--font-geist-mono)] text-[10px] font-semibold uppercase tracking-[0.08em] text-success">
              Next step
            </p>
            <p className="mt-3 text-lg font-medium leading-6">
              Publish the source-date language beside every result.
            </p>
            <p className="mt-5 text-[12px] leading-5 text-foreground-secondary">
              Status is {status}. This Project remains private until its owner
              explicitly shares it.
            </p>
          </aside>
        </div>
      )}
    </section>
  );
}
