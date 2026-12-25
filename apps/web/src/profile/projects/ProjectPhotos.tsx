"use client";

import { useEffect, useState } from "react";

import { usePhotos, usePicture } from "./photosClient";
import styles from "./ProjectPhotos.module.css";

import { SectionHead } from "@/components/patterns/PageHead";
import { say } from "@/components/patterns/Say/say";
import { Sheet, sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { ResolvingImage } from "@/components/ui/ResolvingImage";
import { Camera } from "@/icons";
import { whyFailed } from "@/lib/http/whyFailed";
import {
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  PHOTO_WORDS_MAX,
  photoDaySchema,
  type ProjectPhoto,
} from "@/projectRecord/photo";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/*
 * Photos of the real thing, by the day: a batch, a stall, a sign going up.
 * They are what the project's people say, so each names who added it, and
 * they stay out of Facts, Stage and every chart. Only people on the project
 * see them.
 */

/** Photos shown at first, and added by each press of "more". */
const SHOWN = 6;

const dayOf = (photo: ProjectPhoto) =>
  formatBuffaloDate(photo.day, { month: "short" });

function Photo({
  projectId,
  photo,
  by,
  canDelete,
  onDelete,
}: {
  projectId: string;
  photo: ProjectPhoto;
  /** "you", or their name. */
  by: string;
  canDelete: boolean;
  onDelete: (photo: ProjectPhoto) => Promise<void>;
}) {
  const { src, failed, again } = usePicture(projectId, photo.id);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const day = dayOf(photo);
  const name = photo.words ?? `Photo from ${day}`;

  async function remove() {
    setBusy(true);
    setProblem(null);
    try {
      await onDelete(photo);
    } catch (error) {
      setProblem(
        error instanceof Error
          ? whyFailed(error.message)
          : "That didn’t delete. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <li className={styles["photo"]}>
      <Button
        variant="surface"
        className={styles["open"]}
        aria-label={failed ? `Load ${name} again` : `Open ${name}`}
        onClick={() => (failed ? again() : setOpen(true))}
      >
        <span className={styles["frame"]}>
          {src ? (
            <ResolvingImage src={src} alt="" className={styles["picture"]} />
          ) : failed ? (
            "Didn’t load. Try again"
          ) : null}
        </span>
      </Button>
      {photo.words ? <p className={styles["words"]}>{photo.words}</p> : null}
      <p className={styles["by"]}>
        <time dateTime={photo.day}>{day}</time> · Added by {by}
      </p>
      {open ? (
        <div data-instrument="">
          <Sheet
            title={day}
            width="wide"
            onClose={() => setOpen(false)}
            locked={busy}
          >
            <div className={sheet["body"]}>
              {src ? (
                <img src={src} alt={name} className={styles["large"]} />
              ) : null}
              {photo.words ? (
                <p className={styles["words"]}>{photo.words}</p>
              ) : null}
              {problem ? (
                <p className={sheet["failed"]} role="alert">
                  {problem}
                </p>
              ) : null}
            </div>
            <div className={sheet["foot"]}>
              <p className={sheet["promise"]}>Added by {by}</p>
              {canDelete ? (
                <ConfirmButton
                  label="Delete"
                  confirm="Delete this photo"
                  size="regular"
                  busy={busy}
                  onConfirm={() => void remove()}
                />
              ) : null}
            </div>
          </Sheet>
        </div>
      ) : null}
    </li>
  );
}

function AddPhoto({
  onAdd,
  onClose,
}: {
  onAdd: ReturnType<typeof usePhotos>["add"];
  onClose: () => void;
}) {
  const [today] = useState(() => todayIso());
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [day, setDay] = useState(today);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      return undefined;
    }
    const made = URL.createObjectURL(file);
    setPreview(made);
    return () => {
      setPreview(null);
      URL.revokeObjectURL(made);
    };
  }, [file]);

  function choose(next: File | null) {
    const big = next !== null && next.size > PHOTO_MAX_BYTES;
    setProblem(big ? "That photo is over 9 MB. Choose a smaller one." : null);
    setFile(big ? null : next);
  }

  async function submit() {
    if (!file || busy) {
      return;
    }
    const given = photoDaySchema(today).safeParse(day);
    if (!given.success) {
      setProblem(given.error.issues[0]?.message ?? "Pick the day");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await onAdd({ file, day, words });
      say({
        look: "toast",
        tone: "done",
        text: "Photo added",
        irreversible: true,
      });
      onClose();
    } catch (error) {
      setProblem(
        error instanceof Error
          ? whyFailed(error.message)
          : "That didn’t save. Try again.",
      );
      setBusy(false);
    }
  }

  return (
    <Sheet title="Add a photo" onClose={onClose} locked={busy}>
      <form
        className={sheet["composer"]}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className={sheet["body"]}>
          <Field.Root>
            <Field.Label>Photo</Field.Label>
            <Input
              type="file"
              accept={PHOTO_TYPES}
              disabled={busy}
              onChange={(event) => choose(event.target.files?.[0] ?? null)}
            />
            <Field.Description>
              Where it was taken and your camera’s details are removed.
            </Field.Description>
          </Field.Root>
          {preview ? (
            <img
              src={preview}
              alt="The one you chose"
              className={styles["chosen"]}
            />
          ) : null}
          <Field.Root>
            <Field.Label>Day</Field.Label>
            <Input
              type="date"
              value={day}
              max={today}
              disabled={busy}
              onChange={(event) => setDay(event.target.value)}
            />
          </Field.Root>
          <Field.Root>
            <Field.Label>What it shows (optional)</Field.Label>
            <Input
              value={words}
              maxLength={PHOTO_WORDS_MAX}
              placeholder="First batch"
              disabled={busy}
              onChange={(event) => setWords(event.target.value)}
            />
          </Field.Root>
          {problem ? (
            <p className={sheet["failed"]} role="alert">
              {problem}
            </p>
          ) : null}
        </div>
        <div className={sheet["foot"]}>
          <p className={sheet["promise"]}>
            Only people on this project see it.
          </p>
          <Button
            type="submit"
            disabled={!file || busy}
            status={busy ? "pending" : undefined}
          >
            Add
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

export function ProjectPhotos({
  projectId,
  canAdd,
  owner,
}: {
  projectId: string;
  canAdd: boolean;
  /** An owner can delete anyone's. */
  owner: boolean;
}) {
  const { uid, photos, people, failed, again, add, remove } =
    usePhotos(projectId);
  const [adding, setAdding] = useState(false);
  const [shown, setShown] = useState(SHOWN);

  // Someone who can only look, with nothing to look at, sees no empty section.
  if (!canAdd && !failed && !photos?.length) {
    return null;
  }
  const more = Math.max(0, (photos?.length ?? 0) - shown);

  return (
    <section className={styles["part"]} aria-labelledby="photos-head">
      <SectionHead
        id="photos-head"
        title="Photos"
        count={photos?.length ? photos.length : undefined}
        aside={
          canAdd ? (
            <Button variant="ghost" size="xs" onClick={() => setAdding(true)}>
              <Camera size={14} aria-hidden="true" />
              Add a photo
            </Button>
          ) : null
        }
      />
      {failed ? (
        <p className={styles["quiet"]} role="status">
          The photos didn’t load.{" "}
          <Button variant="link" size="xs" onClick={() => void again()}>
            Try again
          </Button>
        </p>
      ) : photos && !photos.length ? (
        <p className={styles["quiet"]}>
          Show it coming together: the first batch, the sign going up.
        </p>
      ) : photos ? (
        <ul className={styles["photos"]}>
          {photos.slice(0, shown).map((photo) => (
            <Photo
              key={photo.id}
              projectId={projectId}
              photo={photo}
              by={
                photo.addedBy === uid
                  ? "you"
                  : (people[photo.addedBy]?.name ?? "someone")
              }
              canDelete={owner || (canAdd && photo.addedBy === uid)}
              onDelete={remove}
            />
          ))}
        </ul>
      ) : null}
      {more ? (
        <Button
          variant="ghost"
          size="sm"
          className={styles["more"]}
          onClick={() => setShown(shown + SHOWN)}
        >
          {more} more
        </Button>
      ) : null}
      {adding ? (
        <div data-instrument="">
          <AddPhoto onAdd={add} onClose={() => setAdding(false)} />
        </div>
      ) : null}
    </section>
  );
}
