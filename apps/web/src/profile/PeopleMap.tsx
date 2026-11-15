"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { Face, Move, Thumb } from "./parts";
import m from "./PeopleMap.module.css";
import type { PersonModel } from "./peopleModel";

interface MapProject {
  readonly name: string;
  readonly picture: string | null | undefined;
  readonly icon?: string | null | undefined;
}

interface Tie {
  readonly person: string;
  readonly project: string;
  readonly d: string;
}

/**
 * Who holds what, drawn: the people who opened your work on the left, the ones
 * who haven't yet on the right, your projects between them, and a thin line
 * from each person to each project they were sent. Pointing at someone lights
 * their lines; choosing them opens them beside the list.
 */
export function PeopleMap({
  people,
  projects,
  selected,
  onSelect,
}: {
  people: readonly PersonModel[];
  projects: readonly MapProject[];
  selected: string | null | undefined;
  onSelect: (id: string) => void;
}) {
  const held = people.filter((person) => person.projects.length > 0);
  const opened = held.filter(
    (person) => person.opensTotal > 0 || person.question,
  );
  const waiting = held.filter(
    (person) => !(person.opensTotal > 0 || person.question),
  );
  const shown = projects.filter((project) =>
    held.some((person) =>
      person.projects.some((one) => one.name === project.name),
    ),
  );
  const frame = useRef<HTMLDivElement>(null);
  const [ties, setTies] = useState<readonly Tie[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<string | null>(null);
  const lit = hover ?? selected ?? null;

  useLayoutEffect(() => {
    const root = frame.current;
    if (!root) {
      return undefined;
    }
    const held = people.filter((person) => person.projects.length > 0);
    const opened = held.filter(
      (person) => person.opensTotal > 0 || person.question,
    );
    const draw = () => {
      const box = root.getBoundingClientRect();
      const spot = (selector: string, side: "left" | "right") => {
        const node = root.querySelector<HTMLElement>(selector);
        if (!node) {
          return null;
        }
        const rect = node.getBoundingClientRect();
        return {
          x: (side === "left" ? rect.left : rect.right) - box.left,
          y: rect.top + rect.height / 2 - box.top,
        };
      };
      const next: Tie[] = [];
      for (const person of held) {
        const leftSide = opened.includes(person);
        for (const project of person.projects) {
          const from = spot(
            `[data-map-person="${CSS.escape(person.id)}"]`,
            leftSide ? "right" : "left",
          );
          const to = spot(
            `[data-map-project="${CSS.escape(project.name)}"]`,
            leftSide ? "left" : "right",
          );
          if (!from || !to) {
            continue;
          }
          const bend = (to.x - from.x) / 2;
          next.push({
            person: person.id,
            project: project.name,
            d: `M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`,
          });
        }
      }
      setTies(next);
      setSize({ w: box.width, h: box.height });
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(root);
    return () => watch.disconnect();
  }, [people]);

  if (held.length === 0 || shown.length === 0) {
    return null;
  }
  const personRow = (person: PersonModel, side: "left" | "right") => (
    <li key={person.id}>
      <Move
        tone="quiet"
        data-map-person={person.id}
        data-lit={lit === person.id ? "" : undefined}
        aria-pressed={selected === person.id}
        data-side={side}
        onPointerEnter={() => setHover(person.id)}
        onPointerLeave={() => setHover(null)}
        onFocus={() => setHover(person.id)}
        onBlur={() => setHover(null)}
        onClick={() => onSelect(person.id)}
      >
        <Face person={person} size={28} />
        <span>{person.name}</span>
      </Move>
    </li>
  );
  const litProjects = new Set(
    ties.filter((tie) => tie.person === lit).map((tie) => tie.project),
  );
  return (
    <div className={m["map"]} ref={frame} aria-label="Who has which project">
      <svg
        className={m["ties"]}
        width={size.w}
        height={size.h}
        viewBox={`0 0 ${size.w} ${size.h}`}
        aria-hidden
      >
        {ties.map((tie) => (
          <path
            key={`${tie.person}-${tie.project}`}
            d={tie.d}
            data-lit={
              lit === null
                ? undefined
                : tie.person === lit || tie.project === lit
                  ? "on"
                  : "off"
            }
          />
        ))}
      </svg>
      <div className={m["side"]}>
        <h3>Opened your work</h3>
        <ul>{opened.map((person) => personRow(person, "left"))}</ul>
      </div>
      <ul className={m["projects"]}>
        {shown.map((project) => (
          <li
            key={project.name}
            data-map-project={project.name}
            data-lit={litProjects.has(project.name) ? "" : undefined}
            onPointerEnter={() => setHover(project.name)}
            onPointerLeave={() => setHover(null)}
          >
            <Thumb
              name={project.name}
              picture={project.picture}
              mark={project.icon}
            />
            <span>{project.name}</span>
          </li>
        ))}
      </ul>
      <div className={m["side"]} data-side="right">
        <h3>Not opened yet</h3>
        {waiting.length > 0 ? (
          <ul>{waiting.map((person) => personRow(person, "right"))}</ul>
        ) : (
          <p>Everyone you sent something has looked.</p>
        )}
      </div>
    </div>
  );
}
