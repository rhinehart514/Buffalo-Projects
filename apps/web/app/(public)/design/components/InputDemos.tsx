"use client";

/**
 * /design — the input / control family, every state.
 *
 * Renders Input, Textarea, Select, and Switch across rest, hover, focus,
 * disabled, and error so the screenshot gate (PRIMITIVES.md §4) can judge
 * them. Hover and focus are live — point at or tab into a control to see
 * the hairline shift and the one blue ring. The whole family sits on the
 * `h-9` control line.
 */

import type { ReactNode } from "react";
import { useState } from "react";

import {
  Alert,
  Checkbox,
  DropField,
  Input,
  Select,
  Switch,
  Textarea,
} from "@/components/ui";

/** A shared no-op for demo controls whose changes we intentionally ignore. */
const noop = () => undefined;

const EVIDENCE_OPTIONS = [
  { value: "code", label: "Code — repos, commits, deploys" },
  { value: "hardware", label: "Hardware — devices, builds" },
  { value: "operator", label: "Operator — civic, community, ops" },
  { value: "research", label: "Research — papers, analysis" },
];

function Field({
  caption,
  children,
}: {
  caption: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-foreground-secondary">
        {caption}
      </p>
      {children}
    </div>
  );
}

function StateColumn({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-3">
      <p className="eyebrow-strong">{title}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  );
}

export function InputDemos() {
  const [track, setTrack] = useState("code");
  const [visibility, setVisibility] = useState("private");
  const [switchRest, setSwitchRest] = useState(false);
  const [switchOn, setSwitchOn] = useState(true);
  const [checkboxOn, setCheckboxOn] = useState(true);

  // DropField is the join DROP front door — a live one so the source marker and
  // the rest→primary submit transition can be judged by typing.
  const [dropEmpty, setDropEmpty] = useState("");
  const [dropRepo, setDropRepo] = useState(
    "https://github.com/jacobrhinehart/buffalo-transit-live",
  );

  return (
    <div className="space-y-10">
      <p className="max-w-[68ch] text-[13px] leading-relaxed text-foreground-secondary">
        One control line (h-9), one hairline, one blue focus ring. Tab through
        the fields to see the ring; the error state re-tints the ring to brick
        red without removing it. Disabled recedes without changing hue.
      </p>

      {/* INPUT */}
      <StateColumn title="Input">
        <Field caption="Rest / hover">
          <Input placeholder="Point at me — the hairline lifts" />
        </Field>
        <Field caption="Focus">
          <Input placeholder="Tab in for the blue ring" />
        </Field>
        <Field caption="With label + helper">
          <Input
            label="Project name"
            helperText="Shown on your public record."
            placeholder="Buffalo Projects"
          />
        </Field>
        <Field caption="Disabled">
          <Input
            placeholder="Disabled"
            disabled
            value="Locked value"
            readOnly
          />
        </Field>
        <Field caption="Error">
          <Input
            label="Handle"
            error="That handle is already taken."
            defaultValue="jacobrhinehart"
          />
        </Field>
        <Field caption="With icon">
          <Input
            placeholder="Search"
            leftIcon={<span className="text-[13px]">⌕</span>}
          />
        </Field>
      </StateColumn>

      {/* TEXTAREA */}
      <StateColumn title="Textarea">
        <Field caption="Rest">
          <Textarea placeholder="What changed, and why it matters" rows={3} />
        </Field>
        <Field caption="Focus">
          <Textarea placeholder="Tab in for the blue ring" rows={3} />
        </Field>
        <Field caption="With label + helper">
          <Textarea
            label="Notes"
            helperText="Optional context for this entry."
            placeholder="Shipped the synthesis session…"
            rows={3}
          />
        </Field>
        <Field caption="Disabled">
          <Textarea placeholder="Disabled" disabled rows={3} />
        </Field>
        <Field caption="Error">
          <Textarea label="Summary" error="Summary is required." rows={3} />
        </Field>
      </StateColumn>

      {/* SELECT */}
      <StateColumn title="Select">
        <Field caption="Rest / hover — open me">
          <Select
            label="What do you ship?"
            value={track}
            onChange={(e) => setTrack(e.target.value)}
          >
            {EVIDENCE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field caption="Selected value + check">
          <Select
            label="Visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
          >
            <option value="private">Private</option>
            <option value="public">Public</option>
          </Select>
        </Field>
        <Field caption="Placeholder (empty)">
          <Select
            label="Relationship"
            value=""
            placeholder="Select one"
            onChange={noop}
          >
            <option value="" disabled>
              Select one
            </option>
            <option value="teammate">Teammate</option>
            <option value="mentor">Mentor</option>
          </Select>
        </Field>
        <Field caption="Disabled">
          <Select label="Locked" value="code" disabled onChange={noop}>
            <option value="code">Code</option>
          </Select>
        </Field>
        <Field caption="Error">
          <Select
            label="Project"
            value=""
            error="Pick a project to log work against."
            placeholder="No project"
            onChange={noop}
          >
            <option value="">No project</option>
            <option value="a">Synthesis session</option>
          </Select>
        </Field>
      </StateColumn>

      {/* SWITCH */}
      <StateColumn title="Switch">
        <Field caption="Off (neutral track)">
          <Switch
            checked={switchRest}
            onChange={setSwitchRest}
            label="Off example"
          />
        </Field>
        <Field caption="On (blue track)">
          <Switch
            checked={switchOn}
            onChange={setSwitchOn}
            label="On example"
          />
        </Field>
        <Field caption="Focus — tab in for the ring">
          <Switch
            checked={switchRest}
            onChange={setSwitchRest}
            label="Focus example"
          />
        </Field>
        <Field caption="Disabled off">
          <Switch
            checked={false}
            onChange={noop}
            label="Disabled off"
            disabled
          />
        </Field>
        <Field caption="Disabled on">
          <Switch checked onChange={noop} label="Disabled on" disabled />
        </Field>
        <Field caption="On the control line">
          <div className="flex h-9 items-center gap-3 rounded-input border border-border px-3">
            <span className="text-[13px] text-foreground-secondary">
              Let organizations find me
            </span>
            <Switch
              checked={switchOn}
              onChange={setSwitchOn}
              label="Row example"
            />
          </div>
        </Field>
      </StateColumn>

      <StateColumn title="Checkbox and feedback">
        <Field caption="Unchecked">
          <Checkbox
            checked={!checkboxOn}
            onCheckedChange={(checked) => setCheckboxOn(!checked)}
            label="Tuesday evenings"
          />
        </Field>
        <Field caption="Checked + description">
          <Checkbox
            checked={checkboxOn}
            onCheckedChange={setCheckboxOn}
            label="Email me about cohorts"
            description="You can unsubscribe at any time."
          />
        </Field>
        <Field caption="Error feedback">
          <Alert role="alert" variant="destructive" title="Could not save">
            Your answers are still here. Try again.
          </Alert>
        </Field>
      </StateColumn>

      {/* DROPFIELD — the universal join input (paste / drop / pick). */}
      <div className="space-y-3">
        <p className="eyebrow-strong">DropField</p>
        <p className="max-w-[68ch] text-[13px] leading-relaxed text-foreground-secondary">
          One field that takes a pasted link/description, a dragged-in file, and
          a file picker — the join DROP front door. It reuses Input&apos;s field
          chrome, so the focus ring and tokens are identical. The source marker
          beneath is an honest client-side text read (never fake activity);
          Enter submits, Shift+Enter keeps a newline. Type a URL to watch the
          marker resolve and the Add button go primary.
        </p>
        <div className="grid gap-6 lg:grid-cols-2">
          <Field caption="Rest — empty, paste + drop + pick enabled">
            <DropField
              value={dropEmpty}
              onValueChange={setDropEmpty}
              onSubmit={noop}
              onFiles={noop}
              allowFolders
            />
          </Field>
          <Field caption="With a detected source (live marker, primary submit)">
            <DropField
              value={dropRepo}
              onValueChange={setDropRepo}
              onSubmit={noop}
              onFiles={noop}
            />
          </Field>
          <Field caption="Loading — deterministic, real blocking work">
            <DropField
              value="https://github.com/jacobrhinehart/wny-grant-tracker"
              onValueChange={noop}
              onSubmit={noop}
              isLoading
            />
          </Field>
          <Field caption="Error — ring re-tints to brick red, never removed">
            <DropField
              value="not a readable link"
              onValueChange={noop}
              onSubmit={noop}
              error="Couldn't read that. Try a link or a short description."
            />
          </Field>
          <Field caption="Disabled — recedes without changing hue">
            <DropField
              value="Locked while saving"
              onValueChange={noop}
              onSubmit={noop}
              disabled
            />
          </Field>
        </div>
      </div>
    </div>
  );
}
