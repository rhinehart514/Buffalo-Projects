import { GENERATED_SCALES } from "./generated/scales";

function seconds(duration: string): number {
  return Number.parseFloat(duration) / 1000;
}

function bezier(value: string) {
  const points = value.replace(/^cubic-bezier\(|\)$/g, "").split(",");
  return [
    Number(points[0]),
    Number(points[1]),
    Number(points[2]),
    Number(points[3]),
  ] as const;
}

export const DURATION = {
  micro: seconds(GENERATED_SCALES.duration.settleMicro),
  enter: seconds(GENERATED_SCALES.duration.settleEnter),
  exit: seconds(GENERATED_SCALES.duration.settleExit),
  move: seconds(GENERATED_SCALES.duration.settleMove),
  settle: seconds(GENERATED_SCALES.duration.settle),
} as const;

export const EASE = {
  out: bezier(GENERATED_SCALES.easing.settleEnter),
  in: bezier(GENERATED_SCALES.easing.in),
  inOut: bezier(GENERATED_SCALES.easing.inOut),
  gentle: bezier(GENERATED_SCALES.easing.spring),
} as const;
