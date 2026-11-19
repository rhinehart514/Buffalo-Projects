"use client";

import { useRef, useState, type FormEvent } from "react";

import {
  MAKING_LINK_MAX,
  MAKING_SENTENCE_MAX,
  ORGANIZATION_MAX,
  type MakingInput,
  type MyWaitlistView,
} from "../contracts";

import local from "./MakingAnswer.module.css";

import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Line } from "@/profile/OfferingComposer";

/** Saves the whole answer and hands back the entry as stored. */
export type SaveMaking = (input: MakingInput) => Promise<MyWaitlistView | null>;

/** The words a failed save shows: the API's own message when it sent one. */
export function problemFrom(error: Error | null): string {
  return error?.message || "Couldn’t save that. Try again.";
}

/**
 * "What are you making?" on a sheet over the page: a link, a sentence, or one
 * press to say they haven't started; and the organization they're with, if
 * any. Saving replaces the whole answer, so it can be changed any time.
 */
export function MakingSheet({
  entry,
  save,
  onSaved,
  onClose,
}: {
  entry: MyWaitlistView;
  save: SaveMaking;
  onSaved: (entry: MyWaitlistView | null) => void;
  onClose: () => void;
}) {
  const first = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState(entry.makingLink ?? "");
  const [sentence, setSentence] = useState(entry.makingSentence ?? "");
  const [withOrganization, setWithOrganization] = useState(
    entry.organization !== null,
  );
  const [organization, setOrganization] = useState(entry.organization ?? "");
  const [working, setWorking] = useState<string | undefined>();
  const [problem, setProblem] = useState<string | null>(null);

  const organizationValue = withOrganization ? organization : null;

  async function send(input: MakingInput, word: string) {
    setWorking(word);
    setProblem(null);
    try {
      onSaved(await save(input));
    } catch (error) {
      setProblem(problemFrom(error instanceof Error ? error : null));
      setWorking(undefined);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const typed = Boolean(link.trim() || sentence.trim());
    void send(
      {
        link: link.trim() || null,
        sentence: sentence.trim() || null,
        // Changing only the organization keeps "Nothing yet" as it was.
        startingFresh: !typed && entry.startingFresh,
        organization: organizationValue,
      },
      "Saving",
    );
  }

  function startFresh() {
    void send(
      {
        link: null,
        sentence: null,
        startingFresh: true,
        organization: organizationValue,
      },
      "Saving",
    );
  }

  return (
    <Sheet
      title="What are you making?"
      locked={Boolean(working)}
      initialFocus={first}
      onClose={onClose}
    >
      <form className={sheet["composer"]} noValidate onSubmit={submit}>
        <div className={sheet["body"]}>
          <p className={local["sheetLede"]}>
            A link or a sentence is enough. It can be an app, a business, a
            product, a film or a shop.
          </p>
          <Line label="A link to it">
            <Input
              variant="surface"
              ref={first}
              className={sheet["text"]}
              aria-label="A link to it"
              type="url"
              inputMode="url"
              autoComplete="url"
              maxLength={MAKING_LINK_MAX}
              placeholder="Your site, GitHub, shop or a video"
              value={link}
              onChange={(event) => {
                setLink(event.target.value);
                setProblem(null);
              }}
            />
          </Line>
          <Line label="Or say it in a sentence">
            <Textarea
              className={local["sentence"]}
              aria-label="Or say it in a sentence"
              rows={3}
              maxLength={MAKING_SENTENCE_MAX}
              placeholder="A cookbook of my grandmother’s recipes, printed in Buffalo."
              value={sentence}
              onChange={(event) => {
                setSentence(event.target.value);
                setProblem(null);
              }}
            />
          </Line>
          <div className={local["organization"]}>
            <Checkbox
              label="I’m with an organization"
              checked={withOrganization}
              onCheckedChange={(checked) => {
                setWithOrganization(checked);
                setProblem(null);
              }}
            />
            {withOrganization ? (
              <Line label="The organization’s name">
                <Input
                  variant="surface"
                  className={sheet["text"]}
                  aria-label="The organization’s name"
                  autoComplete="organization"
                  maxLength={ORGANIZATION_MAX}
                  value={organization}
                  onChange={(event) => {
                    setOrganization(event.target.value);
                    setProblem(null);
                  }}
                />
              </Line>
            ) : null}
          </div>
          {problem ? (
            <p className={sheet["failed"]} role="alert">
              {problem}
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>You can change this later.</p>
          <Button
            variant="move-quiet"
            disabled={Boolean(working)}
            onClick={startFresh}
          >
            Nothing yet. I want to start.
          </Button>
          <Button variant="move" type="submit" working={working}>
            Save
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
