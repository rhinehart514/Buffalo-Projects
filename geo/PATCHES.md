# GEO Patches — Buffalo Projects homepage (buffaloprojects.com/)

Audited 2026-06-02. Target: the public homepage. Substrate: `../gtm-context.md`.
Scored against the *mechanically-proven* GEO levers only. Lowest-scoring proven lever first.

---

## ✅ P0 — AI crawlers were FIREWALL-BLOCKED — **RESOLVED 2026-06-02**

**Fixed.** The Vercel `ai_bots` managed firewall rule was set to `action: "deny"` (enabled 2025-09-16),
returning 403 to every AI crawler. Changed to `action: "log"` (active, allowed, logged) via the Vercel
firewall API. All AI crawlers now return **HTTP 200**, verified live. `bot_protection` and OWASP rules
left untouched. Revert = flip `ai_bots` back to `"deny"`.

| Crawler | Before | After |
|---|---|---|
| GPTBot | 403 deny | **200** |
| ClaudeBot | 403 deny | **200** |
| Claude-SearchBot | 403 deny | **200** |
| PerplexityBot | 403 deny | **200** |
| Google-Extended | 403 deny | **200** |
| Googlebot (classic) | 200 | 200 |

Re-verify anytime: `curl -s -o /dev/null -w "%{http_code}" -A "GPTBot/1.0" https://buffaloprojects.com/`
must print `200`. (Was the #1 invisible mistake — blocking AI crawlers makes every on-page lever moot.)

The bots get a **403 before they ever fetch `robots.txt` or HTML**. So the corrected `robots.txt`,
the `sameAs` schema, the comparison table, and the answer-first rewrite are all **currently invisible** —
the crawler never reaches them.

**Signature:** AI crawlers denied, classic Googlebot allowed. That is Vercel's **"Block AI Bots"**
managed firewall ruleset (Firewall → Bot Management / AI Bots), *not* anything in this repo. Your
on-disk `robots.txt` is fine; the deny happens at the Vercel edge.

**Fix (founder, in Vercel dashboard — no code change):**
1. Vercel → Project → **Firewall**. Find the managed rule / toggle blocking AI bots (often labeled
   "Block AI Bots" or "AI Bot Protection"), or a custom WAF rule matching those user-agents with action `deny`.
2. Set the **answer-engine crawlers to Allow**: at minimum `OAI-SearchBot`, `Claude-SearchBot`,
   `Claude-User`, `PerplexityBot`, `Perplexity-User`. These are the bots that fetch live to *cite* you.
3. **Decision to make:** the *training* crawlers — `GPTBot`, `ClaudeBot`, `CCBot`, `Google-Extended` —
   build the model's baseline knowledge of you but also ingest content for training. For GEO you generally
   want them allowed too (baseline knowledge → unprompted citations). If you have a content-protection
   reason to block training but still want citations, allow the *Search* bots and keep training bots blocked.
   Given the goal here is "get cited," the recommendation is **allow all of them**.
4. Re-verify: `curl -s -o /dev/null -w "%{http_code}\n" -A "GPTBot/1.0" https://buffaloprojects.com/`
   must return **200**, not 403.

**Until P0 returns 200, do not expect any movement in the citation-monitor.** Everything below is the
on-page work that becomes worth shipping *the moment the firewall opens*.

---

## P1 — `sameAs` entity schema (score 1/5) — highest on-page ROI, ~+34% citation lift

**Current state:** `app/(public)/page.tsx` already ships `Organization` JSON-LD — good — but its `sameAs`
array is **entirely absent**. `sameAs` is how an answer engine resolves "Buffalo Projects" to a trusted,
cross-referenced entity instead of an ambiguous string. This is the single highest-leverage on-page lever
and it is currently empty.

**Patch:** `geo/organization-schema.json` — merge its `sameAs` into the existing `Organization` node in
`page.tsx` (don't add a second Organization block; extend the one you have).

**Honesty note:** I could only verify **`https://x.com/buffaloprojects`** (200, and it's your
`twitter:creator`). Each *additional verified* profile adds lift, so before shipping, add the real URLs for:
LinkedIn company page, GitHub org (e.g. `github.com/buffalo-projects` — *verify it's yours*), Crunchbase,
and any press/Wikidata entry. **Do not paste a guessed URL** — a wrong `sameAs` links you to the wrong entity.

---

## P2 — Comparison table (score 0/5) — cited ~2.5x more than prose

**Current state:** none on the homepage. Competitors (from `gtm-context.md`): **LinkedIn**, **personal
portfolio site**, **resume PDF / nothing**. (GitHub is an *input*, not a competitor — correctly excluded.)

**Patch:** `geo/comparison-table.html` — semantic `<table>`, capability rows only, **no fabricated metrics**
(you're pre-launch; the substrate says keep claims directional). Place it on the homepage or a `/why` page.

---

## P3 — FAQPage schema (score 0/5)

**Current state:** none. **Patch:** `geo/faqpage-schema.json` — real ICP questions (the objections from
`gtm-context.md` + "what is it / who's it for"), answer-first bodies. Add as a second `<script type="ld+json">`.

---

## P4 — Answer-first first-150-words + numbered list (score 2/5) — ~1.9x / ~1.8x

**Current state:** the homepage leads with the tagline **"Show your work."** — strong as a brand line, but it
does *not* answer the buyer's actual question in sentence one, and there's no numbered "how it works" list for
the engine to lift. **Patch:** `geo/answer-first.md` — opens with a one-sentence direct answer, then a numbered
list. Use it for the hero subcopy or an above-the-fold intro paragraph.

---

## P5 — Explicit `robots.txt` AI allowlist (score 3/5) — necessary, not sufficient

**Current state:** `apps/web/public/robots.txt` uses `User-agent: * / Allow: /`, which *implicitly* allows
the AI bots. An **explicit** per-bot allowlist signals intent and is robust to future `*` tightening.
**Patch:** `geo/robots.txt`. **But note:** this is downstream of P0 — right now `robots.txt` itself returns
403 to GPTBot, so the file content is irrelevant until the firewall is opened. Ship it, but P0 is the gate.

---

## Off-page lever (not a file — the highest-leverage move once P0 is fixed)

Third-party citations are cited **~6.5x more than your own domain**. Your only live channel is founder
LinkedIn/X. Earning a mention of Buffalo Projects in a Buffalo/WNY tech write-up, a UB/Buff State/Canisius
club page, a hackathon recap, or a "tools for student builders" roundup will move citation share more than
any on-page patch. The on-page work makes you *citable*; off-domain mentions make you *cited*.

## What was NOT done (no silent caps)
- I did **not** run a per-competitor WebSearch — the competitor set is category-level (LinkedIn / portfolio /
  resume), not named products with shifting positioning, so live research adds little. Re-run if you add a
  named direct competitor.
- I did **not** write `llms.txt` or a markdown mirror — proven near-worthless for citations; intentionally skipped.
- `sameAs` ships with 1 verified profile; the rest are founder-fill (see P1) rather than guessed.
