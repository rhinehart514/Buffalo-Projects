# Marshall Rhinehart Books: first execution packet

Status: ready for founder execution, 2026-08-02

This is the operating slice for the selected agentic GTM selling workflow. It
is intentionally a packet-and-process layer around the existing site and
marketplace accounts, not a new storefront.

## The next product move

Run one complete three-lane proof with a portable sales packet: one ordinary
book, one Buffalo/Amherst book, and the Taylor Caldwell manuscript. Publish
only approved marketplace twins for the first two, prepare specialist routing
for Caldwell, and expand to the full 10 + 5 cohort only after the packet,
inventory lock, and approval boundary work in practice.

Jacob owns accounts, first outreach, price authority, and exceptions. The
agent owns preparation, evidence separation, recommendations, drafts, and
monitoring inside those boundaries.

## What is true now

Observed on the live reference site:

- The collection presents 146 books with search, disposition filters, topic
  browsing, and a sale/lendable distinction.
- Individual pages already support a cover plus additional images, basic
  bibliographic fields, a condition field where available, direct Stripe
  checkout, and a question form.
- The visible collection includes a meaningful Buffalo/Amherst cluster. The
  current site ask is an input to research, never a sold comparable.
- The Taylor Caldwell page is publicly offered at $495 and makes a specific
  1,024-page, William Morris Agency, signature, erased-note, and University
  of Florida correspondence claim. That page is a research lead, not proof of
  identity, authenticity, value, or completeness.

The repository contains the workflow doctrine but no implemented book-selling
operator surface, shared inventory lock, or marketplace synchronizer. The
first version should therefore be a durable packet and a small manual queue.

## The actual experience

1. Jacob opens the queue and chooses the next item by expected value per human
   minute. He does not catalog all 146 books first.
2. He assigns a temporary queue ID, confirms the physical copy is present,
   and adds the fast photo sequence to that item's packet. A durable SKU is
   not considered real until it is written on or attached to the physical
   item and checked against every existing sales channel.
3. The intake pass extracts a draft title, author, publisher, date, edition,
   format, pagination, subjects, visible condition, and special marks. Every
   field is labeled `observed`, `source-confirmed`, `inferred`, or `unknown`.
4. The packet names only the missing photo or fact that could change
   identification, buyer trust, route, or price. If a missing view cannot
   change the decision, the agent does not ask for it.
5. Research is split into realized sales, active asking prices, bibliographic
   sources, and demand signals. The packet keeps those evidence types apart
   and records disagreement instead of forcing a false single number.
6. The venue router recommends one primary lane and one fallback. It shows
   buyer fit, fee exposure, expected time to sale, price confidence,
   negotiation value, return exposure, and the risk of commoditizing the item.
7. The agent drafts an eBay twin and an AbeBooks twin for ordinary and niche
   items. They use the same evidence packet but different title length,
   metadata density, image order, condition language, and price presentation.
8. Jacob approves the route, public claims, price band, offer envelope, and
   publication. The agent does not publish the first item in a new channel or
   send first outreach without that approval.
9. Jacob sends the prepared local, dealer, auction, or institutional messages.
   The agent supplies the packet, a narrow ask, and follow-up timing; it does
   not improvise a valuation or claim a relationship.
10. After publication, the agent records impressions, views, watchers,
    questions, offers, sale speed, returns, and buyer subjects. It proposes
    one intervention at a time.
11. When any channel confirms a sale, the packet changes to `sold`, the item
    is locked, every other listing is withdrawn or marked for withdrawal, and
    the existing packing and shipping process receives the handoff.

## Packet design

The packet is one evidence-first dossier per physical item. It should be
scannable in under a minute, but it must carry enough detail to inspect every
material public claim.

Use this order:

1. **Decision header:** queue ID, durable SKU, lane, state, next action,
   owner, last updated.
2. **Evidence strip:** original photos, source URLs, and a short missing-view
   request if one exists. Originals are preserved; condition and identifying
   details are never generatively altered.
3. **Facts:** title, author, publisher, date, edition/issue, format,
   pagination, dimensions, subjects, signatures, inscriptions, and marks.
4. **Condition:** what was actually seen, what was not inspected, and what
   affects price or return risk.
5. **Claims ledger:** each public claim paired with its evidence or omitted.
6. **Market evidence:** sold comps first, active asks separately, sources,
   date checked, range, confidence, and the question with the highest value
   lift per research minute.
7. **Route decision:** primary venue, fallback, format, fee/time/trust tradeoff,
   and why the item is not going to the other channels yet.
8. **Twin drafts:** eBay and AbeBooks copy, image order, fields, price, and
   approved offer envelope.
9. **Human gates:** publish approval, outreach approval, specialist approval,
   exceptions, and the exact reason for each escalation.
10. **Live loop:** channel IDs, daily signals, one intervention, result, and
    sale-lock state.

The visual rule is simple: evidence is the focal object, not decorative
dashboard chrome. If this becomes a web surface later, it should be a dark,
black-background dossier with white primary text, rectangular status labels,
one obvious approval action, and no equal grid of metrics. For this proof,
Markdown plus original image links is enough.

## First queue

The current site asks below are reference observations captured on 2026-08-02,
not recommended prices or sold evidence. Confirm each physical copy before
research or publication.

### Phase 1: complete the three-lane proof

| Queue ID | Lane | Item | Current site ask | First route | Why it starts here |
| --- | --- | --- | ---: | --- | --- |
| ST-01 | Standard | Buffalo Memories III | $19 | eBay twin, then AbeBooks twin | Straightforward local title with a low-complexity listing path. |
| NI-01 | Buffalo/Amherst | A HISTORY OF THE TOWN OF AMHERST, NEW YORK | $45 | eBay + AbeBooks twins | Tests collector-aware metadata and an Amherst-themed demand moment. |
| SI-01 | Singular | Taylor Caldwell — The Balance Wheel, signed 3-volume typescript | $495 | Research, specialist, institution, or auction route | High uncertainty and specialist value; do not syndicate into the ordinary listing factory. |

The first two items get complete packets and draft marketplace twins. Caldwell
gets a complete evidence packet and outreach-ready research questions, but no
new public listing until the specialist route is approved.

### Phase 2: expand the standard cohort

| Queue ID | Item | Current site ask |
| --- | --- | ---: |
| ST-02 | Niagara Falls | $7 |
| ST-03 | Snyderville | $12 |
| ST-04 | Buffalo's East Side Industry | $12 |
| ST-05 | Buffalo Business Pioneers | $12 |
| ST-06 | Buffalos Waterfront | $12 |
| ST-07 | Buffalo's Pan-American Exposition | $12 |
| ST-08 | Legends, lore and secrets of Western New York | $12 |
| ST-09 | The Aetiology of Tuberculosis | $45 |
| ST-10 | Much Loved Books: Best Sellers of the Ages | $35 |
| ST-11 | Buffalo Memories - The Early Years | $19 |

### Phase 2: expand the Buffalo/Amherst cohort

| Queue ID | Item | Current site ask |
| --- | --- | ---: |
| NI-02 | Glancing Back: a Pictorial History of Amherst, New York | $45 |
| NI-03 | Tower Yearbook 1938 - Amherst High School | $45 |
| NI-04 | Tower Yearbook 1939 - Amherst High School | $45 |
| NI-05 | Tower Yearbook - 1940 Amherst High School | $45 |

The five Amherst items can launch as one coordinated theme only after each
packet has its own evidence and physical lock. A themed drop coordinates
timing and discovery; it does not merge separate books into one unsupported
claim.

## Reachout drafts for Jacob

These are drafts, not messages sent by the agent.

### Amherst/local-history buyer

**Subject:** Amherst history books for your collection or research

I am preparing a small, accurately described group of Amherst history and
school-yearbook books from the Marshall Rhinehart collection. I am checking
condition, editions, and market fit before offering them broadly. If Amherst
local history is relevant to your collecting or research, I can send the
specific titles and photographs. No pressure to buy; I am first trying to put
the material in front of the right people.

### Specialist or auction reviewer for Caldwell

**Subject:** Request for route advice: Taylor Caldwell *The Balance Wheel* typescript

I am evaluating a signed, three-volume Taylor Caldwell *The Balance Wheel*
typescript described as 1,024 pages, with William Morris Agency covers and an
erased or partial note on the first typed page. I am not looking for an
unsupported valuation. Would you be willing to review a short evidence packet
and advise whether the appropriate route is specialist sale, auction,
institutional placement, or further research? I can provide original
photographs, acquisition context, condition details, and the questions still
unresolved.

### University or archive research question

**Subject:** Narrow catalog question about Taylor Caldwell *The Balance Wheel*

Hello, I am verifying a privately held Taylor Caldwell *The Balance Wheel*
typescript. Your Creative Writing Collection guide lists “620, 1024 l., 28
cm,” two typescripts with autograph revisions, published by Scribner in 1951.
Could you confirm whether the 1,024-leaf entry refers to the second typescript
described in the guide, and whether there are distinguishing catalog details
that would help compare a privately held copy? I am asking for catalog and
research guidance, not valuation or authentication.

## Authority boundary

### The agent may prepare or monitor

- photo intake, OCR, bibliographic drafts, condition questions, and claims
  ledgers;
- public sold and active market research with source separation;
- route recommendations and channel-native listing drafts;
- approved price-band calculations and demand-signal summaries;
- listing-age interventions inside Jacob's approved envelope;
- sale locks and the packing/shipping handoff after a confirmed sale.

### Jacob must approve or perform

- seller-account setup, terms, payouts, tax, returns, and shipping policies;
- the first publication in eBay or AbeBooks;
- every singular or high-uncertainty listing;
- asking price, instant-accept threshold, counter range, hard floor, and
  exceptions;
- first contact with a person, dealer, auction house, library, or institution;
- authenticity, provenance, signature, or attribution claims beyond the
  evidence;
- refunds, disputes, cancellations, consignment, and unusual terms.

## Channel decision

Start manually or with assisted drafts. Do not build an API integration before
the packet schema and inventory lock survive the first proof.

eBay's current Inventory API requires a unique seller SKU, an inventory item,
an inventory location, business policies, and a separately published offer.
It supports fixed-price and auction listings, but API-created listings cannot
be edited in Seller Hub; revisions must go through the API. That makes the API
useful after the operating contract is stable, not a prerequisite for the
first three items.

AbeBooks currently offers a Basic plan without a monthly subscription, but a
seller still needs to meet professional operating expectations: process
orders within 96 hours, respond within 48 hours, accept returns without a
restocking fee, ship internationally, and maintain the required business and
tax setup. Only turn it on when Jacob is ready to own those obligations.

## What disappears

- Cataloging all 146 books before learning which lane works.
- Treating the public site's ask as a market valuation.
- One generic description copied across every channel.
- Research that cannot change route, trust, or price.
- Separate photo folders, price notes, outreach notes, and sale status.
- Agent-sent first outreach or unsupervised specialist claims.
- Public visual polish as a substitute for a real buyer signal.

## Reliability requirements

- Every physical item has one verified SKU before it is listed in more than
  one place.
- Every material public claim has a source or an original photo reference.
- Sold comps and active asks remain visibly separate.
- Original photographs remain unchanged and recoverable.
- A confirmed sale locks the item and produces a visible withdrawal checklist
  for every other channel, including the existing direct-checkout site.
- Every external message records the intended recipient, purpose, approval,
  sent time, and next follow-up.
- Uncertainty is a state in the packet, not a hidden footnote.

## Smallest complete product

The smallest real version is three copied packet templates, one inventory-lock
sheet, two approved listing twins, one Caldwell research packet, and a 14-day
signal log. It is complete when Jacob can start from three physical books and
reach one of these visible outcomes without inventing a new process:

- an approved, live eBay/AbeBooks listing pair;
- a specialist or institutional review request with evidence attached; or
- a confirmed sale with every other channel marked for withdrawal and the
  normal packing/shipping handoff prepared.

## Proof

The direction is supported if, in the first proof:

- three packets are complete without repeated rework;
- the two ordinary items can reach approved listing drafts in a measured,
  repeatable number of human minutes;
- at least one real buyer signal appears within 14 days, or the absence of a
  signal yields a clear diagnosis and one controlled intervention;
- Caldwell produces at least one useful archive, dealer, auction, or
  institutional response before any new listing;
- no duplicate sale, unsupported material claim, or policy violation occurs.

The direction is challenged if the packet takes more human time than the
value it unlocks, evidence cannot be captured reliably, the marketplace
account obligations are not workable, or buyers respond to a different lane
than the route logic predicts.

## Founder decision

Approve the Phase 1 three-item proof and set the price/offer envelopes for the
two ordinary items. Then send the prepared Amherst and Caldwell outreach. The
public website redesign stays paused until the first buyer signals show a
specific conversion problem that a site change can solve.

## Sources

- Existing collection: https://marshallrhinehart.com/books/
- Current Caldwell page: https://marshallrhinehart.com/books/book.php?slug=taylor-caldwell-the-balance-wheel-signed-3-volume-typed-manuscript-typescript-1024-pages
- University of Florida Creative Writing Collection: https://www.uflib.ufl.edu/spec/manuscript/guides/CWA-H.htm
- eBay Inventory API overview: https://developer.ebay.com/api-docs/sell/inventory/static/overview.html
- AbeBooks seller plans and requirements: https://www.abebooks.com/books/sell/

