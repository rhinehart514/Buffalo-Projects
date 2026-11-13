// Faces on a track, laid out so none is cut by another. Pure, client-safe.

/** A face's target and the room it takes beside the next one (px). */
export const FACE_TARGET = 26;
/** Faces overlap by 2 (22 across, 20 apart) plus their 2 px ring: initials stay whole. */
export const FACE_STEP = 20;
/** Most things a pile shows: faces, or faces and the "+N" that stands for the rest. */
export const PILE_SLOTS = 3;
/** The air kept between one pile's ring and the next. */
const GAP = 2;

export interface PileFace {
  readonly id: string;
  /** Days back from today. */
  readonly back: number;
}

export interface Pile {
  /** The day the pile's newest face sits on: its right edge is that day's centre. */
  readonly back: number;
  /** Faces shown, oldest first. */
  readonly faces: readonly string[];
  /** Faces not shown: the pile ends in "+N" when this is more than 0. */
  readonly more: number;
}

/** How many slots a pile of this many faces takes. */
function slots(count: number): number {
  return Math.min(count, PILE_SLOTS);
}

/**
 * Piles for faces over days `pitch` px apart. Faces on one day stack, at most
 * three slots wide, ending at that day. Where a pile would run into the one
 * on the day before it, the two become one pile at the later day (each face
 * still says its own day), so nothing is clipped or covered.
 */
export function facePiles(
  faces: readonly PileFace[],
  pitch: number,
): readonly Pile[] {
  const days = new Map<number, string[]>();
  for (const face of faces) {
    const list = days.get(face.back);
    if (list) {
      list.push(face.id);
    } else {
      days.set(face.back, [face.id]);
    }
  }
  // Oldest day first, the way the track reads.
  const clusters = [...days.entries()]
    .sort(([a], [b]) => b - a)
    .map(([back, ids]) => ({ back, ids }));
  const merged: { back: number; ids: string[] }[] = [];
  // From today backwards, so a pile grows into the days before it.
  for (let index = clusters.length - 1; index >= 0; index -= 1) {
    const cluster = clusters[index];
    if (!cluster) {
      continue;
    }
    for (;;) {
      const before = clusters[index - 1];
      if (!before) {
        break;
      }
      const room = (before.back - cluster.back) * pitch;
      const needs =
        FACE_TARGET + (slots(cluster.ids.length) - 1) * FACE_STEP + GAP;
      if (room >= needs) {
        break;
      }
      cluster.ids = [...before.ids, ...cluster.ids];
      clusters.splice(index - 1, 1);
      index -= 1;
    }
    merged.unshift(cluster);
  }
  return merged.map(({ back, ids }) => {
    const over = ids.length > PILE_SLOTS;
    // A crowded pile keeps the newest faces and ends in "+N".
    const shown = over ? ids.slice(-(PILE_SLOTS - 1)) : ids;
    return { back, faces: shown, more: ids.length - shown.length };
  });
}
