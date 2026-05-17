# Firebase Emulator Seed

Buffalo uses the Firebase Emulator Suite for contributor-friendly local work. A
contributor should be able to inspect real-looking project data without touching
production credentials.

## Local Seed

```bash
pnpm emulators
pnpm seed:emulator
```

`seed/projects.json` is the source catalog. It contains 20 cross-discipline
student projects across chemistry, business, design, creative work,
engineering, research, community, and hackathon-style builds.

The seed script writes the current app shape into the Firestore emulator:

- `builders/{uid}`
- `builders/{uid}/projects/{projectId}`
- `builders/{uid}/workEntries/{projectId}-update`
- `vouches/{projectId}-vouch`

An exported emulator snapshot can still be added later with
`firebase emulators:export ./seed/export` if startup speed becomes the main
constraint.
