# Firebase Setup Notes (Current)

This app is deployed on **Vercel (Next.js)**, not Firebase Hosting.
Firebase is used for Auth, Firestore, Storage, and Admin SDK-backed server routes.

## 1) Firebase services to enable

- Authentication (Email/Password and any enabled providers)
- Firestore
- Storage (if uploads are used)

## 2) Client config env vars (Vercel)

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`

## 3) Admin SDK secret (required)

- `FIREBASE_SERVICE_ACCOUNT_BASE64`

Generate it from your Firebase service account JSON:

```bash
base64 -i service-account.json | pbcopy
```

Paste that value into Vercel as `FIREBASE_SERVICE_ACCOUNT_BASE64`.

## 4) Rules deployment

From repo root:

```bash
firebase deploy --only firestore:rules,storage
```

## 5) Verify after deploy

- Auth flows work
- Firestore reads/writes for expected paths work
- Server API routes using Admin SDK work:
  - `POST /api/apply`
  - `POST /api/mentor`
  - `POST /api/auth/join`

## Important

- Keep service account keys out of source control.
- Firestore/Storage rules are the core authorization boundary for user data.
