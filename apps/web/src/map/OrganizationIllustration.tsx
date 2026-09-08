import { useId } from "react";
import type { CSSProperties } from "react";

import styles from "./OrganizationIllustration.module.css";

const sketches = [
  "M&T",
  "Rich’s",
  "ACV",
  "Cap",
  "Pennant",
  "Sponge candy",
  "Cereal",
  "Bottle",
  "Wing",
  "Weck",
  "Grain elevators",
  "469",
] as const;

export function Sketch({
  crop,
  source,
}: {
  crop: readonly number[];
  source: string;
}) {
  const id = useId();
  const [x, y, width, height] = crop;
  return (
    <svg viewBox={crop.join(" ")} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id}>
          <rect x={x} y={y} width={width} height={height} />
        </clipPath>
      </defs>
      <image
        href={`/images/release/organization/${source}.png`}
        width="1254"
        height="1254"
        clipPath={`url(#${id})`}
      />
    </svg>
  );
}

export function OrganizationIllustration({
  composition = "compact",
}: {
  composition?: "compact" | "expanded";
}) {
  if (composition === "expanded") {
    return (
      <div className={styles["expanded"]} aria-hidden="true">
        {[0, 1, 4, 2, 10, 11].map((index) => (
          <div key={index} className={styles["expandedSketch"]}>
            <Sketch
              crop={[
                [50, 330, 630, 930][index % 4] ?? 0,
                [100, 470, 830][Math.floor(index / 4)] ?? 0,
                280,
                330,
              ]}
              source="buffalo-sketches"
            />
          </div>
        ))}
        <div className={styles["expandedRocket"]}>
          <Sketch crop={[700, 670, 470, 530]} source="company-sketches" />
          <strong>Your organization</strong>
        </div>
      </div>
    );
  }
  return (
    <div className={styles["organization"]} aria-hidden="true">
      <div className={styles["scene"]}>
        {sketches.map((name, index) => {
          const row = Math.floor(index / 4);
          const column = index % 4;
          return (
            <div
              key={name}
              className={styles["sketch"]}
              style={
                {
                  left: `${([0, 66, 214, 280][column] ?? 0) / 3.4}%`,
                  top: `${row * 65}px`,
                  "--delay": `${index * 0.11}s`,
                  "--tilt": `${[-5, 4, -3, 5][column]}deg`,
                } as CSSProperties
              }
            >
              <Sketch
                crop={[
                  [50, 330, 630, 930][column] ?? 0,
                  [100, 470, 830][row] ?? 0,
                  280,
                  330,
                ]}
                source="buffalo-sketches"
              />
            </div>
          );
        })}
        <div className={styles["rocket"]}>
          <Sketch crop={[700, 670, 470, 530]} source="company-sketches" />
        </div>
      </div>
      <strong>Your organization</strong>
    </div>
  );
}
