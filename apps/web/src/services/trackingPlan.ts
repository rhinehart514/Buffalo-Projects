/**
 * Every event Google Analytics may receive, and the decision each serves.
 * The bet is that people in WNY looking for work come back every week, so the
 * plan is the steps of that: a visit, a job seen, its posting opened, an
 * alert set, and coming back (GA's own new vs returning). `track()` accepts
 * only these names; anything else is a type error, so nothing is tagged
 * without being added here first. The census counts every visitor; this is
 * the consent-gated sample for what they do.
 */
export const TRACKING_PLAN = {
  // A visit, and a job viewed: page views on /jobs/<slug> (content group jobs).
  page_view: "a page was read; its content_group names the section",
  source_opened: "a listing's own posting or event page was opened",
  outbound_click: "another off-site link was followed",
  alert_subscribed: "a search was saved for alert email",
  share: "a link was sent to someone",
  sign_up: "an account's first sign-in, with its method",
  login: "a later sign-in, with its method",
  conversion_cohort_interest_registered: "a Tuesday night signup",
} as const;

export type TrackedEvent = keyof typeof TRACKING_PLAN;

type ConversionEvent = Extract<TrackedEvent, `conversion_${string}`>;
export type ConversionType = ConversionEvent extends `conversion_${infer T}`
  ? T
  : never;
