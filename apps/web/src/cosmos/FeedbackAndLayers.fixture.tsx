"use client";

import { useState } from "react";

import { say } from "@/components/patterns/Say/say";
import { SayToaster } from "@/components/patterns/Say/SayToaster";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { Popover } from "@/components/ui/Popover";
import { Skeleton } from "@/components/ui/Skeleton";
import { AlertTriangle, Info, Lock, Settings } from "@/icons";

function FeedbackAndLayers() {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <main className="mx-auto grid max-w-4xl gap-10 py-6">
      <header>
        <p className="eyebrow-strong">Feedback and layers</p>
        <h1 className="mt-2 text-3xl font-semibold">
          Consequence, interruption, and recovery
        </h1>
      </header>

      <section className="grid gap-4" aria-labelledby="alerts-heading">
        <h2 id="alerts-heading" className="text-lg font-semibold">
          Alerts
        </h2>
        <Alert title="Source observation">
          This opening was last observed two days ago. The employer remains
          authoritative.
        </Alert>
        <Alert variant="success" title="Correction accepted">
          The updated source will appear in the next public projection.
        </Alert>
        <Alert variant="destructive" title="Could not verify this claim">
          Keep the current record unpublished until a source can support it.
        </Alert>
      </section>

      <section className="grid gap-4" aria-labelledby="empty-heading">
        <h2 id="empty-heading" className="text-lg font-semibold">
          Empty, error, and permission states
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <EmptyState
            title="Nothing saved yet"
            description="Save a useful Job or Event on this device."
            icon={<Info />}
            action={<Button size="sm">Explore Buffalo</Button>}
          />
          <EmptyState
            variant="error"
            title="Source unavailable"
            description="The last verified record remains visible while the source recovers."
            icon={<AlertTriangle />}
            action={
              <Button size="sm" variant="secondary">
                Retry
              </Button>
            }
          />
          <EmptyState
            variant="permission"
            title="Private Project"
            description="Its owner has not shared this work with you."
            icon={<Lock />}
          />
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="loading-heading">
        <h2 id="loading-heading" className="text-lg font-semibold">
          Static loading reservations
        </h2>
        <div
          className="grid max-w-2xl gap-4"
          aria-busy="true"
          aria-label="Loading example"
        >
          <Skeleton variant="title" />
          <Skeleton variant="text" />
          <Skeleton variant="text" className="w-4/5" />
          <div className="flex gap-2">
            <Skeleton variant="chip" />
            <Skeleton variant="chip" />
          </div>
          <Skeleton variant="block" />
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="layers-heading">
        <h2 id="layers-heading" className="text-lg font-semibold">
          Popover, menu, dialog, and toast
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <Popover.Root>
            <Popover.Trigger render={<Button variant="outline" />}>
              Show provenance
            </Popover.Trigger>
            <Popover.Content className="w-72 rounded-control border border-border bg-card p-6 shadow-lg">
              <Popover.Title className="text-sm font-semibold">
                Source claim
              </Popover.Title>
              <Popover.Description className="mt-2 text-sm text-foreground-secondary">
                Observed on the employer’s official careers page.
              </Popover.Description>
              <Popover.Close
                render={<Button className="mt-4" size="sm" variant="ghost" />}
              >
                Close
              </Popover.Close>
            </Popover.Content>
          </Popover.Root>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Open record menu"
                />
              }
            >
              <Settings aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem>Copy source link</DropdownMenuItem>
              <DropdownMenuItem>Report a correction</DropdownMenuItem>
              <DropdownMenuItem disabled>Manage source</DropdownMenuItem>
              <DropdownMenuItem destructive>Remove saved item</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="destructive" onClick={() => setDialogOpen(true)}>
            Remove item
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              say({
                look: "toast",
                tone: "done",
                text: "Saved on this device",
                irreversible: true,
              })
            }
          >
            Show toast
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Remove this saved item?"
        description="This changes only the saved collection on this device."
        confirmLabel="Remove"
        destructive
        onConfirm={() => setDialogOpen(false)}
      />
      <SayToaster />
    </main>
  );
}

export default FeedbackAndLayers;
