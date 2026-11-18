"use client";

import { AnimatePresence, m } from "motion/react";
import { useRef, useState, type ReactNode } from "react";

import b from "./ProjectBold.module.css";
import type { PersonRef } from "./tableModel";

import { Face } from "@/components/ui/Face";
import { Thumb } from "@/components/ui/Thumb";

/** How far the pointer travels before a press becomes a drag. */
const SLOP = 5;

/**
 * Send by hand: pick up the project's picture and drop it on someone. While
 * it is held, the people who don't have it yet fan out under the picture; a
 * drop opens Send with them already filled in. The Send button stays the way
 * to do it from the keyboard.
 */
export function DragToSend({
  name,
  picture,
  mark,
  people,
  onDrop,
  children,
}: {
  name: string;
  picture?: string | null | undefined;
  mark?: string | null | undefined;
  /** Who it can go to: people known to you who don't have it. */
  people: readonly PersonRef[];
  onDrop: (person: PersonRef) => void;
  children: ReactNode;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const [held, setHeld] = useState<{ x: number; y: number } | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const target = (x: number, y: number) =>
    document
      .elementsFromPoint(x, y)
      .map((element) => element.closest<HTMLElement>("[data-drop-person]"))
      .find((element) => element !== null)?.dataset["dropPerson"] ?? null;

  if (people.length === 0) {
    return <div className={b["dragWrap"]}>{children}</div>;
  }
  return (
    <div className={b["dragWrap"]}>
      <div
        className={b["dragSource"]}
        data-held={held ? "" : undefined}
        title="Drag onto someone to send it"
        onPointerDown={(event) => {
          if (
            event.button !== 0 ||
            event.pointerType === "touch" ||
            event.target instanceof HTMLInputElement
          ) {
            return;
          }
          start.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const from = start.current;
          if (!from) {
            return;
          }
          if (
            !held &&
            Math.hypot(event.clientX - from.x, event.clientY - from.y) < SLOP
          ) {
            return;
          }
          setHeld({ x: event.clientX, y: event.clientY });
          setOver(target(event.clientX, event.clientY));
        }}
        onPointerUp={(event) => {
          const dropped = held ? target(event.clientX, event.clientY) : null;
          start.current = null;
          setHeld(null);
          setOver(null);
          const person = people.find((one) => one.name === dropped);
          if (person) {
            onDrop(person);
          }
        }}
        onPointerCancel={() => {
          start.current = null;
          setHeld(null);
          setOver(null);
        }}
      >
        {children}
      </div>
      <AnimatePresence>
        {held ? (
          <m.ul
            key="fan"
            className={b["fan"]}
            aria-label="Drop on someone"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
            transition={{ type: "spring", duration: 0.3, bounce: 0 }}
          >
            {people.slice(0, 7).map((person, index) => (
              <m.li
                key={person.name}
                data-drop-person={person.name}
                data-over={over === person.name ? "" : undefined}
                initial={{ opacity: 0, y: -8, scale: 0.9 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: over === person.name ? 1.08 : 1,
                }}
                transition={{
                  type: "spring",
                  duration: 0.32,
                  bounce: 0.2,
                  delay: index * 0.03,
                }}
              >
                <Face person={person} size={44} />
                <span>{person.name}</span>
              </m.li>
            ))}
          </m.ul>
        ) : null}
      </AnimatePresence>
      {held ? (
        // What's in hand: the project, small, under the pointer.
        <div
          className={b["inHand"]}
          style={{ left: held.x, top: held.y }}
          data-over={over ? "" : undefined}
          aria-hidden
        >
          <Thumb name={name} picture={picture} mark={mark} />
          <span>{over ? `To ${over.split(" ")[0]}` : name}</span>
        </div>
      ) : null}
    </div>
  );
}
