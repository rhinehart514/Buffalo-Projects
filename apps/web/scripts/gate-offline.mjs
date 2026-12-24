/**
 * Fails the release gate's calls to Grants.gov and USAspending at once.
 * Loaded only by the gate's build and E2E server (`node --import`, from
 * scripts/verify.mjs), beside e2e-clock.mjs.
 *
 * /funding reads both live while it prerenders, with a 45-second timeout and
 * one retry, so a slow federal API held the gate for up to 90 seconds. The page
 * already says when a source didn't answer, so the read never decided the
 * result. Production builds don't load this file: they read both for real.
 */
const FEDERAL_HOSTS = new Set(["api.grants.gov", "api.usaspending.gov"]);

const realFetch = globalThis.fetch;

globalThis.fetch = async function gateFetch(input, init) {
  const url = new URL(
    input instanceof Request ? input.url : input,
    "http://localhost",
  );
  if (FEDERAL_HOSTS.has(url.hostname)) {
    throw new Error(`The release gate doesn't call ${url.hostname}`);
  }
  return realFetch(input, init);
};
