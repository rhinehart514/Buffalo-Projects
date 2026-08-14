"use client";

import { useState } from "react";

import {
  Button,
  ButtonGroup,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui";

export function RecipeDemos() {
  const [view, setView] = useState<"all" | "saved">("all");

  return (
    <div className="grid gap-10 xl:grid-cols-2">
      <div className="space-y-8">
        <div className="space-y-3">
          <p className="eyebrow-strong">Item · source-backed row</p>
          <div className="border-y border-border">
            <Item>
              <ItemContent>
                <ItemTitle>Frontend Engineer</ItemTitle>
                <ItemDescription>
                  Prototype employer · Buffalo or remote · source checked Aug 12
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button size="sm" variant="outline">
                  Why shown
                </Button>
              </ItemActions>
            </Item>
          </div>
        </div>

        <div className="space-y-3">
          <p className="eyebrow-strong">Button Group · one related choice</p>
          <ButtonGroup aria-label="Opportunity view">
            <Button
              size="sm"
              variant={view === "all" ? "primary" : "outline"}
              aria-pressed={view === "all"}
              onClick={() => setView("all")}
            >
              All
            </Button>
            <Button
              size="sm"
              variant={view === "saved" ? "primary" : "outline"}
              aria-pressed={view === "saved"}
              onClick={() => setView("saved")}
            >
              Saved
            </Button>
          </ButtonGroup>
        </div>

        <div className="space-y-3">
          <p className="eyebrow-strong">Input Group · explicit source</p>
          <InputGroup>
            <InputGroupAddon>github.com/</InputGroupAddon>
            <InputGroupInput
              aria-label="Repository path"
              defaultValue="buffalo-projects/jobs"
            />
            <InputGroupAddon>↗</InputGroupAddon>
          </InputGroup>
        </div>
      </div>

      <div className="space-y-8">
        <div className="space-y-3">
          <p className="eyebrow-strong">Field · composed validation</p>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="recipe-project">Project name</FieldLabel>
              <Input id="recipe-project" defaultValue="Jobs source audit" />
              <FieldDescription>
                Owner-controlled. Unfinished work is welcome.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="recipe-next-step">Next step</FieldLabel>
              <Input
                id="recipe-next-step"
                aria-invalid="true"
                aria-describedby="recipe-next-step-error"
              />
              <FieldError id="recipe-next-step-error">
                Name one concrete next step.
              </FieldError>
            </Field>
          </FieldGroup>
        </div>

        <article className="typeset border-l-4 border-success pl-5">
          <p className="eyebrow-strong">Typeset · public explanation</p>
          <h2>Why this opportunity is here</h2>
          <p>
            Buffalo Projects keeps the source, the last successful check, and
            what remains unknown together. Software can shorten the search; it
            cannot make a hiring judgment or invent certainty.
          </p>
          <blockquote>
            Unknown is a useful state when the source cannot be checked.
          </blockquote>
        </article>
      </div>
    </div>
  );
}
