"use client";

import { useState } from "react";

import { Empty } from "@/components/patterns/Empty";
import { say } from "@/components/patterns/Say/say";
import { SayToaster } from "@/components/patterns/Say/SayToaster";
import { Button } from "@/components/ui/Button";
import { Collapsible } from "@/components/ui/Collapsible";
import { ConfirmDialog } from "@/components/ui/Dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Popover } from "@/components/ui/Popover";
import { Skeleton } from "@/components/ui/Skeleton";
import { AlertTriangle, Info, Lock, Settings } from "@/icons";

function FeedbackAndLayers() {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <main className="mx-auto grid max-w-4xl gap-10 py-6">
      <header>
        <p className="eyebrow-strong">Feedback and layers</p>
        <h1 className="mt-2 text-page font-medium">
          Consequence, interruption, and recovery
        </h1>
      </header>

      <section className="grid gap-4" aria-labelledby="empty-heading">
        <h2 id="empty-heading" className="text-title font-medium">
          Empty: nothing yet, error and gated
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <Empty
            title="Nothing saved yet"
            description="Save a useful Job or Event on this device."
            icon={<Info />}
            action={<Button size="sm">Explore Buffalo</Button>}
          />
          <Empty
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
          <Empty
            variant="gated"
            title="Private Project"
            description="Its owner has not shared this work with you."
            icon={<Lock />}
          />
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="loading-heading">
        <h2 id="loading-heading" className="text-title font-medium">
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
        <h2 id="layers-heading" className="text-title font-medium">
          Popover, menu, dialog, and toast
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <Popover.Root>
            <Popover.Trigger render={<Button variant="outline" />}>
              Show provenance
            </Popover.Trigger>
            <Popover.Content className="w-72 rounded-control border border-line bg-card p-6 shadow-float">
              <Popover.Title className="text-body font-medium">
                Source claim
              </Popover.Title>
              <Popover.Description className="mt-2 text-body text-ink-2">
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

          <Collapsible.Root>
            <Collapsible.Trigger render={<Button variant="ghost" size="sm" />}>
              Show older checks
            </Collapsible.Trigger>
            <Collapsible.Panel className="mt-2 text-body text-ink-2">
              Passed nightly since Nov 4; last failed Nov 2.
            </Collapsible.Panel>
          </Collapsible.Root>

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
