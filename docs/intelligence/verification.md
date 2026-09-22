# Verification evidence, September 22, 2026

The implementation was built against the exact held integration source at `70b67af964e90c5655530958657ac88cbfae7051` (PR #60). PR #61's temporary source-only review commit `63ac77b16908809a3144dba7eb65949eea5cb1b0` was recovered from private GitHub Actions run `35748148275`. Locked dependencies were reused; no dependency or lockfile changes were needed.

## Completed checks

| Check                                      | Observed result                   | Scope                                                                                                                                                                 |
| ------------------------------------------ | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Intelligence contracts and component tests | 114 passed in 12 files            | Real discovery, provider adapter with injected responses, source revocation, identity, journal, workspace, evaluation and React interactions.                         |
| Existing staged regression suite           | 116 passed in 19 files            | Events, acquisition, build cycles, asks, exhibits, production, operating interface and real MCP HTTP/SDK composition.                                                 |
| Real Auth/Firestore integration            | 18 new tests passed               | Actual route handlers, verified auth, transactions, revision races, publication withdrawal, private export, account deletion, journal and authorized cron execution.  |
| Earlier combined emulator regression run   | 32 passed in 3 files              | The same 18 intelligence cases plus 14 existing build persistence/deletion cases; the final intelligence rerun adds an explicit successful cron-processing assertion. |
| Whole web application TypeScript check     | Passed                            | Existing application and new modules on pinned TypeScript 5.8.3.                                                                                                      |
| Additional strict intelligence test check  | Passed                            | New unit/component/integration tests and their application dependencies.                                                                                              |
| Changed intelligence ESLint check          | Passed, zero warnings             | Core, routes, UI and MCP registration.                                                                                                                                |
| React component browser review             | Passed                            | Actual search component, synthetic responses, desktop 1440px and mobile 390px; filtering, expanded evidence, no horizontal overflow or page errors.                   |
| Component accessibility scan               | Zero violations, 20 checks passed | The rendered synthetic search experience; not a product-wide accessibility certification.                                                                             |
| Actual Next.js development route           | Compiled and HTTP 200             | `/intelligence`, correct heading, Next 15.5.25.                                                                                                                       |
| Synthetic evaluation                       | Completed without paid calls      | Four labeled synthetic requests, dataset digest `579235f400a22d56fb19156994d0f8e7c0785e42951fc5183c4272b26b4e7a98`. Not a Buffalo outcome/calibration benchmark.      |

The new MCP tests use the real installed SDK 1.29.0. Existing server HTTP tests previously inherited JSDOM's AbortSignal while Node supplied Request, producing realm-mismatch 503 responses. Those server-only tests now explicitly select the Node environment. The shared browser setup only installs matchMedia when a window exists. Assertions and production request handling were not weakened. The existing operating interface still runs in JSDOM and passes.

Emulator tests used only `demo-buffalo-staged` with local Auth and Firestore. They created and cleaned uniquely prefixed synthetic fixtures. The account-deletion case exercised real Auth/Firestore cleanup and an injected empty storage enumerator; it did not validate a live object-storage service. The cron case processed a due private intent successfully and recorded zero provider calls. It did not activate a scheduler or deliver an external message.

## Limitations and failed attempts

The repository-wide anti-slop command did not finish locally: the existing native Oxlint binary aborted inside its allocator, including a retry with worker counts bounded. That is not a passing release gate, nor evidence that no new native lint findings exist. The unchanged full repository CI remains authoritative. No baseline or rule was changed.

An initial broad regression attempt ran MCP server tests under JSDOM and failed 17 cases. The Node environment correction above produced the subsequent complete 116-test pass. Resource-constrained overlapping browser/typecheck/test attempts were interrupted; only complete runs are counted above.

The managed Chromium installation blocked direct localhost navigation. The browser review therefore used actual React components rendered in memory with synthetic responses, while the actual Next.js route was separately compiled and requested. A full authenticated Next.js browser journey and production build remain unverified. This distinction must not be collapsed into an end-to-end release claim.

No live Jev request, production deployment, model ranking activation, scheduled delivery, source-license approval or real-world outcome study was performed. The provider adapter is contract-tested, not live-service validated. Complete-city ingestion, generic entity merges, embedding retrieval, generative investigation and partner actions remain outside this implementation.

## Reproduction

See `operations.md` for exact commands and demo-only emulator constraints. The new `intelligence.yml` workflow repeats focused contracts, strict types, application types, MCP/build regressions, lint and local-only evaluation with no runtime secrets. The existing build-emulator workflow includes the added real integration tests. These targeted results do not replace the full release gates or readiness requirements in `readiness.md`.
