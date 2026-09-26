"use client";

import Link from "next/link";

import { SpacePublicView } from "../../../../(public)/spaces/SpacePublicView";
import workbench from "../../Workbench.module.css";

import { useSpaceManagement, cohortRequestModes } from "./useSpaceManagement";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";

export function SpaceManagementDetail({ spaceId }: { spaceId: string }) {
  const {
    data,
    requests,
    requestError,
    loading,
    busy,
    error,
    conflict,
    name,
    setName,
    description,
    setDescription,
    website,
    setWebsite,
    access,
    setAccess,
    requestMode,
    setRequestMode,
    availability,
    setAvailability,
    timezone,
    setTimezone,
    capabilities,
    setCapabilities,
    origins,
    setOrigins,
    requestInboxOpen,
    setRequestInboxOpen,
    preview,
    setPreview,
    previewHeading,
    unsavedChanges,
    load,
    savePublicFacts,
    saveRequestSetting,
    saveAdvanced,
    changeLifecycle,
    showPreview,
    confirmOperatorAcceptance,
    reloadRequests,
    decide,
  } = useSpaceManagement(spaceId);
  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-12" aria-busy="true">
        <p className="text-sm text-foreground-secondary">
          Loading Space controls…
        </p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-12">
        <h1 className="text-3xl font-semibold">Space unavailable</h1>
        <p role="alert" className="mt-3 text-sm text-foreground-secondary">
          {error}
        </p>
        <Link
          href="/manage/spaces"
          className="mt-6 inline-block text-sm underline"
        >
          Back to manage
        </Link>
      </div>
    );
  }

  const space = data.space;
  if (data.role === "operator-steward") {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-12 lg:px-10">
        <header>
          <Link
            href="/manage/spaces"
            className="text-sm text-foreground-secondary underline"
          >
            ← All spaces
          </Link>
          <p className="mt-7 text-xs font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
            Operator confirmation
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">
            {space.displayName}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-foreground-secondary">
            This private draft names an Organization you currently steward as
            its operator. Confirm only if that Organization accepts
            responsibility for the Space relationship.
          </p>
        </header>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <section className="border-t border-border py-6">
          <h2 className="text-lg font-semibold">Relationship to confirm</h2>
          <dl className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                Space
              </dt>
              <dd className="mt-1 text-sm">{space.displayName}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                Place record
              </dt>
              <dd className="mt-1 text-sm">{space.placeId}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                Named operator
              </dt>
              <dd className="mt-1 text-sm">
                {space.operatorOrganizationIds.join(", ")}
              </dd>
            </div>
          </dl>
          <p className="mt-6 text-sm leading-6 text-foreground-secondary">
            Acceptance records the operator relationship and grants your account
            manager access to this Space. It does not publish the Space or
            change ownership of the place.
          </p>
          <Button
            type="button"
            disabled={busy !== null}
            status={busy === "operator-acceptance" ? "pending" : undefined}
            className="mt-5"
            onClick={() => void confirmOperatorAcceptance()}
          >
            {busy === "operator-acceptance"
              ? "Confirming…"
              : "Accept operator relationship"}
          </Button>
        </section>
      </div>
    );
  }

  if (data.role === "service") {
    return (
      <div className={workbench["spacePage"]}>
        <header>
          <Link
            href="/manage/spaces"
            className="text-sm text-foreground-secondary underline"
          >
            ← All spaces
          </Link>
          <p className="mt-7 text-xs font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
            Read-only private projection · revision {space.revision}
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">
            {space.displayName}
          </h1>
          <p className="mt-2 text-sm text-foreground-secondary">
            This grant can read the private Space record but cannot edit,
            publish, withdraw, or decide requests.
          </p>
        </header>

        <section className="border-t border-border py-6">
          <h2 className="text-lg font-semibold">Public facts</h2>
          <dl className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                Place
              </dt>
              <dd className="mt-1 text-sm">{space.placeId}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                Lifecycle
              </dt>
              <dd className="mt-1 text-sm">{space.lifecycle}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                Description
              </dt>
              <dd className="mt-1 text-sm">
                {space.authoredDescription ?? "No description provided."}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                Access
              </dt>
              <dd className="mt-1 text-sm">
                {space.publicAccessSummary ?? "No access summary provided."}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                Availability
              </dt>
              <dd className="mt-1 text-sm">
                {space.publicAvailability?.summary ??
                  "No availability provided."}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                Requests
              </dt>
              <dd className="mt-1 text-sm">{space.cohortRequests}</dd>
            </div>
          </dl>
        </section>

        <section className="border-t border-border py-6">
          <h2 className="text-lg font-semibold">Capabilities</h2>
          {space.publicCapabilities.length === 0 ? (
            <p className="mt-3 text-sm text-foreground-secondary">
              No public capabilities listed.
            </p>
          ) : (
            <ul className="mt-4 space-y-4">
              {space.publicCapabilities.map((capability) => (
                <li key={capability.id}>
                  <p className="text-sm font-medium">{capability.name}</p>
                  <p className="mt-1 text-sm text-foreground-secondary">
                    {capability.description}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  }

  if (preview) {
    return (
      <div>
        <section
          className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6"
          aria-label="Private Space preview"
        >
          <div>
            <h1
              ref={previewHeading}
              tabIndex={-1}
              className="text-lg font-semibold"
            >
              Private preview
            </h1>
            <p className="mt-2 text-sm text-foreground-secondary">
              Saved revision {preview.space.revision}. Previewing does not
              publish this Space. Related events appear on the published page.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setPreview(null)}
          >
            Back to editing
          </Button>
        </section>
        <SpacePublicView
          space={preview.space}
          connections={preview.connections}
          preview
        />
      </div>
    );
  }

  return (
    <div className={workbench["spacePage"]}>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <Link
            href="/manage/spaces"
            className="text-sm text-foreground-secondary underline"
          >
            ← All spaces
          </Link>
          <p className="mt-7 text-xs font-semibold uppercase tracking-[0.18em] text-foreground-secondary">
            {space.lifecycle} · {data.role} · revision {space.revision}
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">
            {space.displayName}
          </h1>
          <p className="mt-2 text-sm text-foreground-secondary">
            Manage requests to use your Space, then keep its public details up
            to date.
          </p>
        </div>
      </header>

      <nav
        className={workbench["navigation"]}
        aria-label="Space management sections"
      >
        <a href="#access-requests">
          Requests
          {requests.filter((request) => request.status === "requested").length >
          0
            ? ` (${requests.filter((request) => request.status === "requested").length})`
            : ""}
        </a>
        <a href="#public-facts">Public information</a>
        <a href="#space-publication">Publication</a>
        <a href="#space-settings">Settings</a>
      </nav>

      {conflict ? (
        <section
          role="alert"
          className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm"
        >
          <p>This copy is stale. Reload before making another decision.</p>
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => void load()}
            className="mt-3"
          >
            Reload current record
          </Button>
        </section>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <section id="space-publication" className={workbench["publication"]}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
            {space.lifecycle === "active" ? "Public now" : "Next to publish"}
          </p>
          <h2 className="mt-2 text-lg font-semibold">
            {space.lifecycle === "active"
              ? "Published"
              : data.publication.ready
                ? "Ready to publish"
                : `Resolve ${data.publication.missing[0] ?? "the first publication check"}`}
          </h2>
          <p className="mt-2 text-sm text-foreground-secondary">
            {space.lifecycle === "active"
              ? "This operator-approved record is public."
              : data.publication.ready
                ? "The record passes the publication checks and can be published."
                : (data.publication.reasons[0] ??
                  "The record stays private until this check is resolved.")}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          <Button
            type="button"
            variant="secondary"
            disabled={busy !== null || unsavedChanges}
            onClick={() => void showPreview()}
          >
            {busy === "preview" ? "Opening preview…" : "Preview saved Space"}
          </Button>
          {space.lifecycle === "active" ? (
            <ButtonLink render={<Link href={`/spaces/${space.slug}`} />}>
              View public Space
            </ButtonLink>
          ) : data.publication.ready ? (
            <Button
              type="button"
              disabled={busy !== null || unsavedChanges}
              status={busy === "publish" ? "pending" : undefined}
              onClick={() => void changeLifecycle("publish")}
            >
              {busy === "publish" ? "Publishing…" : "Publish"}
            </Button>
          ) : data.publication.missing[0] === "operator acceptance" ? (
            <Button
              type="button"
              disabled={busy !== null}
              status={busy === "operator-acceptance" ? "pending" : undefined}
              onClick={() => void confirmOperatorAcceptance()}
            >
              {busy === "operator-acceptance"
                ? "Confirming…"
                : "Confirm as operator steward"}
            </Button>
          ) : (
            <ButtonLink href="#public-facts" variant="secondary">
              Review public facts
            </ButtonLink>
          )}
        </div>
      </section>

      {unsavedChanges ? (
        <p role="status" className="text-sm text-foreground-secondary">
          You have unsaved changes. Save each edited section before previewing
          or publishing.
        </p>
      ) : null}

      <section id="access-requests" className={workbench["requestSection"]}>
        <h2 className="text-lg font-semibold">Access requests</h2>
        <p className="mt-2 text-sm text-foreground-secondary">
          Choose who may ask to use this Space. A request never grants access;
          the operator makes every decision.
        </p>
        <details className="mt-5 rounded-xl border border-border p-4">
          <summary className="cursor-pointer text-sm font-medium">
            Request access: {cohortRequestModes[space.cohortRequests]} · Change
          </summary>
          <div className="mt-4 max-w-md">
            <Field.Root>
              <Field.Label nativeLabel={false}>
                Who can request access
              </Field.Label>
              <Select.Root
                value={requestMode}
                items={cohortRequestModes}
                onValueChange={(value) => {
                  if (
                    value === "closed" ||
                    value === "invited" ||
                    value === "open"
                  ) {
                    setRequestMode(value);
                  }
                }}
              >
                <Select.Trigger id="space-request-mode">
                  <Select.Value />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Positioner>
                    <Select.Popup>
                      <Select.Item value="closed">Closed</Select.Item>
                      <Select.Item value="invited">
                        Invited Cohorts only
                      </Select.Item>
                      <Select.Item value="open">Open</Select.Item>
                    </Select.Popup>
                  </Select.Positioner>
                </Select.Portal>
              </Select.Root>
            </Field.Root>
            <Button
              type="button"
              variant="secondary"
              disabled={busy !== null}
              status={busy === "requests" ? "pending" : undefined}
              className="mt-4"
              onClick={() => void saveRequestSetting()}
            >
              {busy === "requests" ? "Saving…" : "Save request setting"}
            </Button>
          </div>
        </details>

        {requestError ? (
          <div className="mt-6 rounded-xl border border-border p-4">
            <p role="alert" className="text-sm">
              Could not load requests. Your Space information is still
              available.
            </p>
            <Button
              type="button"
              variant="secondary"
              className="mt-4"
              disabled={busy !== null}
              onClick={() => void reloadRequests()}
            >
              {busy === "reload-requests"
                ? "Loading requests…"
                : "Retry requests"}
            </Button>
          </div>
        ) : requests.length === 0 && !requestInboxOpen ? (
          <Button
            type="button"
            variant="link"
            className="mt-6"
            onClick={() => setRequestInboxOpen(true)}
          >
            Open request inbox
          </Button>
        ) : (
          <div
            id="space-request-inbox"
            className="mt-8 border-t border-border pt-6"
          >
            <h3 className="text-sm font-semibold">
              Request inbox{requests.length > 0 ? ` (${requests.length})` : ""}
            </h3>
            <p className="mt-2 text-sm text-foreground-secondary">
              Requests carry scheduling context only. The operator decides
              access.
            </p>
            {requests.length === 0 ? (
              <p className="mt-5 rounded-lg bg-foreground/5 p-4 text-sm text-foreground-secondary">
                No Space requests.
              </p>
            ) : (
              <ul className={workbench["requestList"]}>
                {requests.map((request) => (
                  <li key={request.id} className={workbench["requestItem"]}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{request.purposeSummary}</p>
                        <p className="mt-1 text-sm text-foreground-secondary">
                          {new Date(request.requestedStartsAt).toLocaleString()}{" "}
                          to{" "}
                          {new Date(request.requestedEndsAt).toLocaleString()} ·
                          about {request.approximateGroupSize} people
                        </p>
                        <p className="mt-2 text-sm">
                          Contact: {request.contact}
                        </p>
                      </div>
                      <span className="rounded-full bg-foreground/5 px-3 py-1 text-xs font-semibold uppercase">
                        {request.status}
                      </span>
                    </div>
                    {request.accessNeeds || request.equipmentNeeds ? (
                      <dl className="mt-4 grid gap-3 text-sm">
                        {request.accessNeeds ? (
                          <div>
                            <dt className="text-foreground-secondary">
                              Access needs
                            </dt>
                            <dd className="mt-1">{request.accessNeeds}</dd>
                          </div>
                        ) : null}
                        {request.equipmentNeeds ? (
                          <div>
                            <dt className="text-foreground-secondary">
                              Equipment
                            </dt>
                            <dd className="mt-1">{request.equipmentNeeds}</dd>
                          </div>
                        ) : null}
                      </dl>
                    ) : null}
                    {request.operatorResponse ? (
                      <p className="mt-4 text-sm">
                        Response: {request.operatorResponse}
                      </p>
                    ) : null}
                    {request.conditions ? (
                      <p className="mt-2 text-sm">
                        Conditions: {request.conditions}
                      </p>
                    ) : null}
                    {request.status === "requested" ? (
                      <div className="mt-4 flex gap-3">
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => void decide(request, "accepted")}
                        >
                          Accept
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => void decide(request, "declined")}
                        >
                          Decline
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <form
        id="public-facts"
        onSubmit={(event) => void savePublicFacts(event)}
        className="grid gap-6 lg:grid-cols-2"
      >
        <section className="border-t border-border py-6">
          <h2 className="text-lg font-semibold">Public facts</h2>
          <Field.Root className="mt-5">
            <Field.Label htmlFor="space-name">Name</Field.Label>
            <Input
              id="space-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </Field.Root>
          <Field.Root className="mt-4">
            <Field.Label htmlFor="space-description">Description</Field.Label>
            <Textarea
              id="space-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="min-h-24"
            />
          </Field.Root>
          <Field.Root className="mt-4">
            <Field.Label htmlFor="space-website">Operator website</Field.Label>
            <Input
              id="space-website"
              type="url"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </Field.Root>
          <Field.Root className="mt-4">
            <Field.Label htmlFor="space-access">Access summary</Field.Label>
            <Textarea
              id="space-access"
              value={access}
              onChange={(event) => setAccess(event.target.value)}
              className="min-h-20"
            />
          </Field.Root>
        </section>

        <section className="border-t border-border py-6">
          <h2 className="text-lg font-semibold">
            Availability and capabilities
          </h2>
          <Field.Root className="mt-5">
            <Field.Label htmlFor="space-availability">
              Availability summary
            </Field.Label>
            <Textarea
              id="space-availability"
              value={availability}
              onChange={(event) => setAvailability(event.target.value)}
              className="min-h-20"
            />
          </Field.Root>
          <Field.Root className="mt-4">
            <Field.Label htmlFor="space-timezone">Timezone</Field.Label>
            <Input
              id="space-timezone"
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              placeholder="America/New_York"
            />
          </Field.Root>
          <div className="mt-6 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Capabilities</h3>
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() =>
                setCapabilities((items) => [
                  ...items,
                  {
                    id: `capability-${items.length + 1}`,
                    name: "",
                    description: "",
                  },
                ])
              }
            >
              Add capability
            </Button>
          </div>
          {capabilities.length === 0 ? (
            <p className="mt-3 text-sm text-foreground-secondary">
              No public capabilities listed.
            </p>
          ) : (
            <div className="mt-3 space-y-4">
              {capabilities.map((item, index) => (
                <div
                  key={`${item.id}-${index}`}
                  className="rounded-lg border border-border p-3"
                >
                  <Input
                    aria-label={`Capability ${index + 1} name`}
                    value={item.name}
                    placeholder="Name"
                    onChange={(event) =>
                      setCapabilities((items) =>
                        items.map((value, position) =>
                          position === index
                            ? { ...value, name: event.target.value }
                            : value,
                        ),
                      )
                    }
                  />
                  <Textarea
                    aria-label={`Capability ${index + 1} description`}
                    value={item.description}
                    placeholder="What the operator makes available"
                    onChange={(event) =>
                      setCapabilities((items) =>
                        items.map((value, position) =>
                          position === index
                            ? { ...value, description: event.target.value }
                            : value,
                        ),
                      )
                    }
                    className="mt-2 min-h-16"
                  />
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="mt-2"
                    onClick={() =>
                      setCapabilities((items) =>
                        items.filter((_, position) => position !== index),
                      )
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="lg:col-span-2">
          <Button
            type="submit"
            disabled={busy !== null || !name.trim()}
            status={busy === "save" ? "pending" : undefined}
            className="mt-5"
          >
            {busy === "save" ? "Saving…" : "Save public facts"}
          </Button>
        </div>
      </form>

      <details id="space-settings" className="border-t border-border py-6">
        <summary className="cursor-pointer text-sm font-semibold">
          Advanced
        </summary>
        <p className="mt-3 text-sm text-foreground-secondary">
          Configure embeds or withdraw a published Space. These settings do not
          change who operates the place.
        </p>
        <form onSubmit={(event) => void saveAdvanced(event)} className="mt-6">
          <h2 className="text-base font-semibold">Embedding</h2>
          <p className="mt-2 max-w-2xl text-sm text-foreground-secondary">
            Only these exact HTTPS origins may embed the public Space record.
            One origin per line. Empty means embedding is disabled.
          </p>
          <Field.Root className="mt-4 max-w-2xl">
            <Field.Label htmlFor="space-origins">Allowed origins</Field.Label>
            <Textarea
              id="space-origins"
              value={origins}
              onChange={(event) => setOrigins(event.target.value)}
              placeholder="https://operator.example"
              className="min-h-24 font-mono"
            />
          </Field.Root>
          <Button
            type="submit"
            variant="secondary"
            disabled={busy !== null}
            status={busy === "advanced" ? "pending" : undefined}
            className="mt-4"
          >
            {busy === "advanced" ? "Saving…" : "Save embed settings"}
          </Button>
        </form>
        {space.lifecycle === "active" && data.role === "owner" ? (
          <div className="mt-8 border-t border-border pt-6">
            <h2 className="text-base font-semibold">Publication</h2>
            <p className="mt-2 text-sm text-foreground-secondary">
              Withdrawing removes this Space from public discovery. Its private
              operator record remains intact.
            </p>
            <Button
              type="button"
              variant="secondary"
              disabled={busy !== null}
              status={busy === "withdraw" ? "pending" : undefined}
              className="mt-4"
              onClick={() => void changeLifecycle("withdraw")}
            >
              {busy === "withdraw" ? "Withdrawing…" : "Withdraw Space"}
            </Button>
          </div>
        ) : null}
      </details>
    </div>
  );
}
