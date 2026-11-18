"use client";

/**
 * Face - a person: their own picture when their login is known, else their
 * initials on one of six quiet grounds, the same one for a name every time.
 * The link anyone can open shows a link glyph instead.
 */

import styles from "./Face.module.css";
import { Icon } from "./Icon";
import { appearClass, Arriving } from "./OwnPicture";

/** Who a face is of: the parts of a person it draws. */
export interface FacePerson {
  readonly name: string;
  /** The first letters of their name, for a face when there is no photo. */
  readonly initials: string;
  /** Their own picture, when known. Never a stand-in. */
  readonly photo: string | null;
  /** True for the link anyone can open: nobody in particular. */
  readonly anyone?: true;
}

/** One of six quiet grounds, the same one for a name every time. */
function tintOf(name: string): number {
  let sum = 0;
  for (const char of name) {
    sum = (sum * 31 + (char.codePointAt(0) ?? 0)) % 9973;
  }
  return sum % 6;
}

export function Face({
  person,
  size = 24,
  ring,
}: {
  person: FacePerson;
  size?: 18 | 22 | 24 | 28 | 44 | 56 | 96;
  /** The blue ring: this one is live right now. */
  ring?: boolean | undefined;
}) {
  return (
    <span
      data-slot="face"
      className={`${styles["face"]} ${appearClass}`}
      data-size={size}
      data-ring={ring ? "true" : undefined}
      data-tint={
        person.anyone || person.photo ? undefined : tintOf(person.name)
      }
      title={person.name}
      aria-hidden
    >
      {person.anyone ? <Icon name="link" size={size >= 44 ? 18 : 12} /> : null}
      {person.anyone ? null : person.initials}
      {person.photo ? (
        <Arriving key={person.photo} src={person.photo} lazy />
      ) : null}
    </span>
  );
}
