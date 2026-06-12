# Primary flow — make the back half (Send → Return) flawless

Picked: 2026-06-10. Founder reason: the product's one primary flow ("The
Send") must be flawless before anything else is added; the front half
(arrive → paste → preview → keep) is already strong, but the back half
fails. The founder chose **"Who read your work"** (named viewers) as the
single thing the hub leads with on return — the strongest pull toward
opportunity, and it rides on viewer data the product already captures.

This is an interface spec for the agent who will build it. No prior
session context is assumed. Read `DESIGN.md` (repo root) and the
`buffalo-design` skill before touching UI; all tokens, motion, and the
anti-generic blocklist there are binding.

## The flow this serves

The product's primary flow is **The Send**:

  Arrive → Paste work → it becomes a record → Keep it (account) →
  **Send it** → **Something comes back** → log more.

The first four steps are in good shape and out of scope here. This spec
fixes the last two, which today are the weak points:

- **Send is hidden.** The only real share affordance lives in an
  owner-only toolbar pinned bottom-center, labeled "Send your work" in
  ~10px muted type, below the Customize/Edit controls
  (`apps/web/app/(public)/b/[handle]/OwnerToolbar.tsx` ~376–400). A
  visitor never sees a share option. There are two competing copy-link
  surfaces (`OwnerToolbar` and `ProofActionBar.tsx`), so the hierarchy
  is muddy.
- **Return is silent.** View events are recorded with the viewer's name
  and role (`apps/web/app/api/analytics/views/route.ts`,
  `apps/web/src/services/profileViewService.ts`), and threshold
  notifications are written to the `notifications` collection — but **no
  UI in the authenticated app subscribes to them.** The hub fetches the
  builder's vouches (`apps/web/app/(authenticated)/app/hooks/useAppData.ts`
  ~150) and uses them only to decide whether to show a "request a vouch"
  nudge; it never renders the vouches. The vouch success screen tells the
  voucher the builder "will see it the next time they open Buffalo
  Projects" (`apps/web/app/(public)/vouch/[token]/states/VouchDoneState.tsx`
  ~53) — but there is no surface where they would see it.

The backend for both fixes already exists. This is almost entirely a
surfacing job: render what is already captured.

## Build 1 — Promote the Send to one prominent, celebrated moment

**Hierarchy decision.** Replace the buried 10px row and the duplicate
copy-link surfaces with a single, prominent **Share** action that is the
clear primary action for the record's owner. The send is the payoff of
the whole flow; it must read as the most important thing the owner can
do on their own record, not the smallest.

**What it opens.** A flat `Surface` dialog (hairline border, not glass —
glass is reserved for floating chrome only) containing:

- The live record URL, with a one-tap **Copy** and a "Copied"
  confirmation.
- **A preview card of what the recipient sees** — render the actual
  record's identity + lead work, the same data the public page shows, so
  the builder sees the artifact before they send it.
- **A toggle to preview the Agent / JSON view** of the record. This is
  the differentiator: Buffalo Projects records are machine-readable, so
  the send moment should show both the human card and the JSON twin a
  recruiter's agent would read. No other portfolio tool can show this.
- The real channels the builder uses: Copy link, LinkedIn, X, QR code,
  and "Copy as application" (the existing application snippet).

**First-publish moment.** The first time a builder publishes, this is a
real success state — show a genuine "your record is live" moment. A
real success state may use `SPRING.default` to settle (per motion
doctrine). No confetti, no bounce, no pulsing — those are on the
blocklist. The celebration is the clarity of "it's live and here's the
link," not decoration.

**Collapse the duplicates.** One share surface. Fold `ProofActionBar`'s
copy-link and `OwnerToolbar`'s "Send your work" row into this single
action so there is exactly one way to send.

**Grounding (shipped patterns, cited as evidence the shape ships, not
proof it converts):**
- Lovable "Publish your app" — publish panel shows live URL + Live badge
  + visitor count + OG preview in one panel:
  https://mobbin.com/flows/b4833ed6-cfe7-4b4d-aa94-ad132ed0d1c5
- Buy Me a Coffee "Share page" — prominent top-level share button →
  copy / social / QR with "Copied" feedback:
  https://mobbin.com/flows/9df88af8-7551-4c62-a3b7-acbc39175002
- Patreon "Your post is live and ready to share!" — celebrated moment +
  preview card: https://mobbin.com/screens/7a092dd0-bbae-432a-842e-23b5693062ee
- Substack share modal — OG preview card + copy/social row:
  https://mobbin.com/screens/843daa1e-f160-459a-86ec-a04384af3f49

Note: a prominent "Share" button is near-universal and therefore generic
on its own. The differentiated element is the **dual human + agent
preview** — keep that the distinctive part of the dialog.

## Build 2 — Build the Return surface: "Who read your work"

**Hierarchy decision (founder pick).** At the top of the hub (`/app`,
`apps/web/app/(authenticated)/app/HomeScreen.tsx`), lead with **who read
your work** — a named-viewer surface answering "what happened while you
were away" the instant the builder lands.

**What it shows (steady state):**
- Named viewers you already capture: name · role · when (e.g. "Pablo
  Barrera · Employer · today"), mixed with "Anonymous viewer" where no
  identity exists. Source: the view events in
  `profileViewService` / `/api/analytics/views`.
- Vouches received, rendered as discrete events (currently fetched and
  thrown away — just render them from the existing
  `/api/builder/vouches`).
- A simple count roll-up ("3 people this week").

**What it shows (empty state — this is the important one).** When nothing
has come back yet, the surface becomes a **send prompt**, not filler:
"No one's read your work yet — send your record," with the Build-1 Share
action inline. This is owner-facing, so a single clear next step is on
-doctrine (the no-filler rule bars filler on *public* surfaces; owner
surfaces may show one next step). This directly fixes the recurring
"designed for steady-state, breaks at early-state" failure — the empty
state does positioning work by pushing the builder back into the send
loop.

**Wire the notifications that already exist.** Subscribe the authenticated
app to the `notifications` collection that `profileViewService` already
writes to (currently nothing subscribes). Until this surface ships,
**remove the misleading copy** in `VouchDoneState.tsx` (~53) that promises
the builder "will see it the next time they open Buffalo Projects" — that
claim is only honest once this surface is live (never show a feature as
working if it isn't).

**Grounding:**
- Wellfound "Profile views" — named who-viewed-you list, the exact hook:
  https://mobbin.com/flows/f36e7de6-d2d5-409e-9d2e-9830ac4a7e65
- Luma "Profile insights" — honest empty state that converts to a share
  prompt ("Nobody has viewed your profile yet. Share the link…"):
  https://mobbin.com/flows/09de2220-6042-42fe-b2b3-dcf5293fab66
- Peerlist "Analytics" — same honest-empty move:
  https://mobbin.com/flows/cb657706-3e29-44f7-b5ed-a053b01f4830

## The this-week version (smallest honest cut)

- Build 1: wire the existing copy/share/QR actions into one prominent
  `Surface` dialog with the human preview card; the Agent-view toggle and
  first-publish moment can follow immediately after.
- Build 2: render received vouches + a named-viewer list + count on the
  hub from the two endpoints that already return the data; ship the
  honest empty state. Live notification subscription follows.

Neither cut needs new backend — both read data already captured and
stored.

## Proof of life (done = proven, by browser + screenshot)

- Render both surfaces in a real browser at desktop and mobile widths;
  screenshot and critique adversarially against `DESIGN.md` (Modal /
  Linear / Vercel / Read.cv-grade telemetry, not a generic dark
  template). Check **early state** explicitly: a brand-new record with
  one pasted item and zero views must render the Share dialog cleanly and
  the Return surface's send-prompt empty state — no broken layout, no
  filler.
- Behavioral proof once real builders exist: share-action click-rate per
  published builder moves off ~0 (it was hidden); return-visit rate after
  a builder's first send is measurable. State these as the metrics to
  watch, not as results.
- Floor (not the bar): typecheck and
  `node apps/web/scripts/assert-launch-surface.mjs` (run from `apps/web`)
  pass.

## Out of scope / do not do

- Do not redesign the front half of the flow (paste/preview/keep) — it is
  in good shape.
- Do not add view analytics charts, traffic-source breakdowns, or a
  general analytics dashboard — the founder's pick is the named-viewer
  hook, not a metrics page. Keep it to "who read your work."
- Do not introduce vanity metrics or pulsing "live" indicators
  (blocklist).
