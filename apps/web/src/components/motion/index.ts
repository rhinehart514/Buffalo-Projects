/**
 * Motion Components - Reusable animation components
 * Optimized with LazyMotion for minimal bundle size (-86%)
 */

export { LazyMotionProvider } from "./LazyMotionProvider";
export { MotionProvider } from "./MotionProvider";

// The four sanctioned gestures, as reusable surfaces. CONTINUITY is a
// view-transition naming convention (lib/continuity.ts), not a component.
//
// CATCH — a record entry landing + settling.
export { CatchList, CatchItem } from "./Catch";
// REVEAL — scattered pieces resolving into one record.
export { Reveal, RevealItem } from "./Reveal";
