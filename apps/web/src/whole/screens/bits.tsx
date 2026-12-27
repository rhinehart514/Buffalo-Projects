/** The small pieces every screen shares. */
import NumberFlow, { useIsSupported, type Format } from "@number-flow/react";
import { useEffect, useState } from "react";

/** A number that rolls when it changes. A browser that can't roll it shows it plain. */
export function Num({ value, format }: { value: number; format?: Format }) {
  return useIsSupported() ? (
    <NumberFlow value={value} format={format} />
  ) : (
    <span>{value.toLocaleString("en-US", format)}</span>
  );
}

export const spring = { type: "spring", stiffness: 260, damping: 32 } as const;
export const useSize = () => {
  const [s, S] = useState([window.innerWidth, window.innerHeight] as [
    number,
    number,
  ]);
  useEffect(() => {
    const f = () => S([window.innerWidth, window.innerHeight]);
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return s;
};
