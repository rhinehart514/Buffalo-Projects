// The check keys Product state reads. A connection (Stripe, Vercel, an
// analytics script) posts a result under one of these keys and the project's
// state follows; nothing else posts to a stage. Keep this list tiny: a key
// belongs here only when its result means money or visitors.
//
// Revenue: a result whose measure value is above zero within the last 90 days
// makes a project Paid. A connection's key names its provider ("stripe-revenue" is Stripe) and its
// `verdict` says what happened ("3 charges this month"); both show in the proof.
// Users: a result whose measure value is above zero within the last 30 days
// makes a project Used.

export const REVENUE_CHECK_KEYS: readonly string[] = [
  "stripe-revenue",
  "stripe-mrr",
  "revenue",
];

export const USERS_CHECK_KEYS: readonly string[] = [
  "vercel-visitors",
  "visitors",
  "users",
];
