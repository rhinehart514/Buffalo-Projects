# Email door: shared design brief (15 Nov 2026)

Temporary. Delete it, or fold it into `apps/web/DESIGN.md`, before the work merges.

## Who arrives and what they need
Almost everyone arrives from Google on one job, event or employer page. GA4 for 28 days: 167 users and 0 sign-ups. They came for that role or that event. In their first seconds they need the answer: is it real, is it still open, when is it. They are not looking to "join" anything. An account is only worth it as a byproduct of an action they already want, such as asking whether a role is still open or hearing about the next one.

## Mental model (Mobbin: Superlist, Loops, Hashnode, Qatalog, H&M notify-me)
What the best ones share:
- one field, no password
- the action button sits inside or right after the field
- after sending, the same place says "Check your email", names the address, and offers resend and "Open Gmail/Outlook"
- for notify-me (H&M), the email is asked for inside the product page, so you never leave it

**Match:** a single email field, a send-link step, a sent state that names the address, resend.
**Break, which is our edge:**
- **The field opens out of the action itself, in place.** The button "Ask if it's still open" opens into the field, so the person never goes to a /signin page.
- **The sent state names what happens next on this page, not "check your inbox".** For example: "Open the link from rhinehart514@gmail.com's inbox and we'll ask Kaleida Health. Their answer comes to you."
- **The account forms around what they asked for.** After opening the link they land back on the same page, the action is already done, and one dark Say line confirms it.

## The interaction (EmailDoorField)
- **Rest:** a Move pill in the person's words ("Ask if it's still open", "Tell me about the next one"). For the account-only door: "Continue with email".
- **Open:** the pill widens into an `fi / Field`, h44 r12. Use a 260 ms spring, no bounce, width and opacity only, and no layout jump for the rows below; reserve the height. The email input autofocuses, and the action becomes a small Move pill trailing inside the field. Esc collapses it back. Remember the last typed email in localStorage (try/catch) and prefill it.
- **Working:** the trailing pill shows a mono "sending" word and is disabled. No spinner.
- **Sent:** the field cross-fades to one line: "Link sent to **{email}**." Under it, the next-step line, then quiet text buttons: "Open Gmail", "Open Outlook" (only when the domain matches, or both for unknown domains), "Resend" (30 s cooldown shown in mono), "Use another email".
- **Error:** the fix goes in `fi-danger` 13, 8 below the field. Write it in plain words: "That doesn't look like an email."
- **Completing:** the /signin/link page is a calm single moment. Show "Signing you in…", then go straight back to `returnTo`. If the link was opened on another device, ask for the email once ("Which email did you use?"). Expired link: one line plus the field again, prefilled.
- **Motion:** press 96% for 150 ms. Respect prefers-reduced-motion: cross-fade only.
- **Accessibility:** a label on the input (visually hidden is fine), `aria-live="polite"` on the sent and error lines, focus moves to the sent line, and it is fully usable by keyboard.

## Rules (from DESIGN.md and Jacob's taste)
- Lake foundation: cool grey-blue field, white raised plates, **one** blue. One primary action per surface. No cards around everything, no dividers or hairlines, no dots, no glows or gradients, no badge pills, no orange.
- Words are Inter. Numbers, times and keys are the system mono. Controls are 40 high with a 12 radius; Move is a pill.
- Every surface ships hover, press, focus and transition states. Transitions name their properties, never `all`.
- Use existing tokens and primitives (`@/components/ui/*`, the `fi` classes in the profile app's Instrument CSS). No hardcoded colors; `verify:design-system` must pass.
- Copy uses few words, in people's words, with no feature names. Never "magic link". Never "early access" on these doors.
- Verify in the real product with a dev server and screenshots at 1280 and 390 widths, not throwaway HTML.
