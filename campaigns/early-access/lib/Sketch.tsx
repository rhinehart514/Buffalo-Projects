import { useId } from "react";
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
        href={`/early-access/images/release/organization/${source}.png`}
        width="1254"
        height="1254"
        clipPath={`url(#${id})`}
      />
    </svg>
  );
}
