"use client";

import { useSaved } from "./useSaved";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { BookmarkSimple } from "@/icons";
import { savedIdOf } from "@/next-steps/savedId";

/**
 * Save on a job, an event or a funding program, private to whoever pressed
 * it. Signed out it is kept on this device. Pressed again it comes off
 * Saved, with an Undo.
 */
export function SaveButton({
  path,
  title,
}: {
  /** The record's own address: `/jobs/<slug>`, `/events/<id>`, `/funding/<id>`. */
  path: string;
  /** The record's name, for the button's accessible name. */
  title: string;
}) {
  const { saved, device, press } = useSaved();
  const id = savedIdOf(path);
  if (!id) {
    return null;
  }
  const on = saved.has(id);
  const pressed = async () => {
    const first = device.size === 0;
    const outcome = await press(id, title);
    if ((outcome === "device" && first) || outcome === "session") {
      say({
        look: "toast",
        tone: "done",
        text:
          outcome === "device"
            ? "Saved on this device"
            : "Saved for this visit only",
        detail:
          outcome === "device"
            ? "Find it in Saved. Sign in to have it on your others."
            : "This browser doesn’t keep what a site stores.",
        irreversible: true,
      });
    }
  };
  return (
    <Button
      variant="secondary"
      type="button"
      aria-pressed={on}
      aria-label={on ? `Saved: ${title}` : `Save ${title}`}
      onClick={() => void pressed()}
    >
      <BookmarkSimple
        size={16}
        weight={on ? "fill" : "regular"}
        aria-hidden="true"
      />
      {on ? "Saved" : "Save"}
    </Button>
  );
}
