export type ClickType = "demo" | "github" | "supporting" | "contact" | "share";

export const CLICK_TYPES: ClickType[] = [
  "demo",
  "github",
  "supporting",
  "contact",
  "share",
];

export const CLICK_COUNTER_FIELDS = {
  demo: "demoClicks",
  github: "githubClicks",
  supporting: "supportingClicks",
  contact: "contactClicks",
  share: "shareClicks",
} satisfies Record<ClickType, string>;
