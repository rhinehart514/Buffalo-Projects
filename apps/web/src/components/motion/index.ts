/**
 * Motion Components - Reusable animation components
 * Optimized with LazyMotion for minimal bundle size (-86%)
 */

export { LazyMotionProvider } from "./LazyMotionProvider";
export { MotionProvider } from "./MotionProvider";
export { ProgressRing, ProgressRingMini } from "./ProgressRing";

// The four sanctioned gestures, as reusable surfaces. CONTINUITY is a
// view-transition naming convention (lib/continuity.ts), not a component.
//
// CATCH — a record entry landing + settling, with the trust-marker arc.
export { CatchList, CatchItem, TrustMarker } from "./Catch";
// REVEAL — scattered pieces resolving into one record / a through-line.
export { Reveal, RevealItem, RevealStat, ThroughLine } from "./Reveal";
// PRESENCE — a single honest blue settle on a real write.
export { PresenceFlash } from "./PresenceFlash";
