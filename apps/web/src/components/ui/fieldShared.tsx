/** Shared anatomy for text entry and its attached explanation. */
export const fieldBase = "ui-input";
export const fieldLabel = "ui-field-label";
export const fieldDescription = "ui-field-description";

/** How a menu or a select's list grows out of what opened it. */
export const popupMotion =
  "origin-[var(--transform-origin)] transition-[opacity,transform,translate,scale] duration-[var(--duration-micro)] ease-[var(--ease-out)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[starting-style]:scale-[.985] data-[ending-style]:scale-[.985] data-[starting-style]:translate-y-0.5 data-[ending-style]:translate-y-0.5 data-[side=bottom]:data-[starting-style]:-translate-y-0.5 data-[side=bottom]:data-[ending-style]:-translate-y-0.5 data-[side=top]:data-[starting-style]:translate-y-0.5 data-[side=top]:data-[ending-style]:translate-y-0.5 data-[side=left]:data-[starting-style]:translate-x-0.5 data-[side=left]:data-[ending-style]:translate-x-0.5 data-[side=right]:data-[starting-style]:-translate-x-0.5 data-[side=right]:data-[ending-style]:-translate-x-0.5 data-[ending-style]:duration-[calc(var(--duration-micro)_-_30ms)] data-[ending-style]:ease-[var(--ease-exit)] data-[instant]:transition-none motion-reduce:transition-none";
