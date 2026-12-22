"use client";

import { useState } from "react";

import { Grid, type GridProps } from "@/components/patterns/Grid";
import { Button } from "@/components/ui/Button";

/** A grid that opens on its first `visible` rows, the rest behind one button. */
export function FoldedGrid<Key extends string>({
  rows,
  visible,
  ...grid
}: GridProps<Key> & { visible: number }) {
  const [open, setOpen] = useState(false);
  const more = open ? 0 : rows.length - visible;
  return (
    <>
      <Grid {...grid} rows={more > 0 ? rows.slice(0, visible) : rows} />
      {more > 0 ? (
        <Button
          className="mt-3"
          variant="secondary"
          size="sm"
          onClick={() => setOpen(true)}
        >
          Show {more.toLocaleString("en-US")} more
        </Button>
      ) : null}
    </>
  );
}
