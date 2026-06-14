/**
 * Semantic Design Tokens
 *
 * USE THESE in your components, not the primitives.
 * Semantic tokens map primitive values to specific use cases and contexts.
 *
 * Component-level styling is owned by each component's CVA recipe on
 * CSS-var-backed Tailwind classes (see PRIMITIVES.md §0). The orphaned
 * `components.ts` token objects were deleted; consume CSS-var Tailwind
 * classes or these color/typography tokens instead.
 *
 * @example
 * // ✅ CORRECT - Use semantic tokens
 * import { BACKGROUND, TEXT } from '@/tokens/semantic';
 * <div style={{ backgroundColor: BACKGROUND.surface.base }} />
 *
 * // ❌ WRONG - Don't use primitives directly
 * import { COLOR_PRIMITIVES } from '@/tokens/primitives';
 * <div style={{ color: COLOR_PRIMITIVES.neutral[600] }} />
 */

export * from "./colors";
export * from "./typography";
export * from "./motion";
