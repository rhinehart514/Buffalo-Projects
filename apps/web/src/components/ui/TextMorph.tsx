"use client";

// Adapted from Julien Thibeaut's Text Morph on 21st.dev / Motion Primitives.
// Upstream source and MIT license: .21st/references/text-morph.upstream.tsx.txt.
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useId, useMemo } from "react";

/** Keep repeated letters connected as a short action label changes. */
export function TextMorph({ children }: { children: string }) {
  const id = useId();
  const reduce = useReducedMotion();
  const characters = useMemo(() => {
    const counts = new Map<string, number>();
    return Array.from(children).map((label) => {
      const letter = label.toLocaleLowerCase();
      const count = (counts.get(letter) ?? 0) + 1;
      counts.set(letter, count);
      return { id: `${id}-${letter}-${count}`, label };
    });
  }, [children, id]);

  if (reduce) {
    return <span data-slot="text-morph">{children}</span>;
  }
  return (
    <span className="ui-text-morph" data-slot="text-morph">
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        <AnimatePresence initial={false} mode="popLayout">
          {characters.map((character) => (
            <m.span
              key={character.id}
              layoutId={character.id}
              className="ui-text-morph-letter"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{
                type: "spring",
                stiffness: 420,
                damping: 32,
                mass: 0.5,
              }}
            >
              {character.label === " " ? "\u00a0" : character.label}
            </m.span>
          ))}
        </AnimatePresence>
      </span>
    </span>
  );
}
