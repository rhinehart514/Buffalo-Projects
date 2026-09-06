# Local Organization and Space design testing

This setup gives Jacob resource-specific owner grants for fictional records in
Firebase's `demo-buffalo` emulators. It does not read or change production
accounts, claims, Organizations, Spaces, or permissions. The local login is a
separate account from the production account with the same email.

Use Node 24.18.0 and pnpm 10. From the repository root:

```sh
# Terminal 1: Java is required by the Firestore emulator.
pnpm emulators

# Terminal 2: add the design records without clearing other emulator data.
pnpm --filter @buffalo/web seed:design
PORT=3001 pnpm --filter @buffalo/web dev:emulator --hostname 127.0.0.1
```

Open <http://localhost:3001/signin?redirect=%2Fmanage> and use:

- Email: `rhinehart514@gmail.com`
- Emulator-only password: `BuffaloDesign1`

The seed creates an inactive **Design Sandbox Organization** and a draft
**Design Sandbox Space**, plus owner grants for the local account. Both appear
in `/manage`. Their names mark them as local fixtures. No Builder or public
profile is created, and no universal admin bypass is added.

The Organization contract has no draft lifecycle, so the seed uses `inactive`.
The Space references a fictional Place, has no operator acceptance, and accepts
no Cohort requests. Normal publication-readiness checks therefore remain
visible and blocking. Editing and permission testing are supported; this is not
a publication-ready venue or an end-to-end booking fixture.

Separate **Integration Review Organization (local only)** and **Integration
Review Space (local only)** fixtures exercise the published pages. These have
explicit local grants and publication evidence. The Space uses an existing
Place reference strictly for layout testing; it does not establish any real
affiliation with 469 Franklin. See [the page-by-page audit](design-audit.md) for
the preview links and review order.

Rerunning `seed:design` creates only missing documents and preserves existing
edits, grants, and passwords. It refuses an email collision with a different
emulator identity. It never clears Firestore. Do not run the older
`seed:emulator` command over design work you want to retain: that separate seed
clears local Firestore. Emulator data is temporary unless explicitly exported;
stopping the emulators may discard your local edits.

The seed refuses non-loopback Auth or Firestore hosts and any project other
than `demo-buffalo`, and does not load service-account credentials. Never reuse
the public fixture password for a real account.

Focused checks:

```sh
pnpm --filter @buffalo/web test:design-seed
pnpm lint:anti-slop
```
