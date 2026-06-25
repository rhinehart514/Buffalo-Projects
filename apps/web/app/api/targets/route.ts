// @deprecated path — canonical route is `/api/opportunities`. "target" is
// retired from the public surface (ubiquitous-language: one verb per action).
// This thin alias re-exports the real handlers for one release so existing
// agents/clients hitting `/api/targets` don't hard-break. Remove next release.
export { GET, POST } from "../opportunities/route";
