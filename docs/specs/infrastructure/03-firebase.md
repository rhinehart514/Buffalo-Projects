# 03 · Firebase

> Firestore configuration, security rules, indexes, backups, and migrations.

## Purpose

Firebase is Buffalo's persistence layer: Firestore for data, Auth for identity, Storage for files. This spec covers production configuration, security hardening, operational procedures, and disaster recovery.

## Dependencies

- `01-environments.md` — Firebase project IDs per environment
- `02-cicd.md` — deployment of rules and indexes
- Firebase project provisioned with Blaze plan

---

## 3.1 Project structure

### Production

- **Project ID:** `buffalo-prod`
- **Region:** `nam5` (US multi-region)
- **Services:** Firestore, Auth, Storage

### Development

- **Project ID:** `demo-buffalo` (emulator)
- **Services:** Emulator suite

### Billing

- Blaze plan (pay-as-you-go)
- Budget alert at $100/day, hard cap at $500/day
- Firestore: ~$0.18/100K reads, ~$0.18/100K writes
- Storage: ~$0.026/GB/month

---

## 3.2 Firestore configuration

### Database settings

```
Mode: Native
Location: nam5 (United States multi-region)
Concurrency mode: Optimistic
```

### Collection hierarchy

```
builders/{uid}
  └─ projects/{projectId}
      └─ milestones/{milestoneId}
  └─ evidence/{evidenceId}
  └─ workEntries/{entryId}
  └─ vouches/{vouchId}
  └─ metrics/{metricId}
  └─ impactCanvas/{canvasId}

chapters/{chapterId}
  └─ cohorts/{cohortId}
      └─ pods/{podId}
      └─ sessions/{sessionId}
      └─ comms/{commId}
  └─ sponsors/{sponsorId}
      └─ pipeline/{stageId}
  └─ certificationHistory/{entryId}

organizations/{orgId}
  └─ members/{memberId}

partners/
  └─ agreements/{agreementId}
  └─ savedSearches/{searchId}

agentActions/{actionId}
notificationDeliveries/{deliveryId}
notificationPreferences/{uid}
inboundMessages/{messageId}
webhookDeliveries/{deliveryId}
federationAgreements/{agreementId}
verifierFlags/{flagId}
employerPostings/{postingId}
employerMatches/{matchId}
```

---

## 3.3 Security rules

`firestore.rules`:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Helper functions
    function isSignedIn() {
      return request.auth != null;
    }

    function isOwner(uid) {
      return isSignedIn() && request.auth.uid == uid;
    }

    function hasRole(role) {
      return isSignedIn() && request.auth.token[role] == true;
    }

    function isAdmin() {
      return hasRole('admin');
    }

    function isOrganizer() {
      return hasRole('organizer');
    }

    function isPartner() {
      return hasRole('partner');
    }

    // Builders - own data
    match /builders/{uid} {
      allow read: if isSignedIn();
      allow write: if isOwner(uid);

      match /projects/{projectId} {
        allow read: if isSignedIn();
        allow write: if isOwner(uid);

        match /milestones/{milestoneId} {
          allow read: if isSignedIn();
          allow write: if isOwner(uid);
        }
      }

      match /evidence/{evidenceId} {
        allow read: if isOwner(uid) || isOrganizer();
        allow write: if isOwner(uid);
      }

      match /workEntries/{entryId} {
        allow read: if isOwner(uid) || isOrganizer();
        allow write: if isOwner(uid);
      }

      match /vouches/{vouchId} {
        allow read: if isSignedIn();
        allow create: if isSignedIn() && request.auth.uid != uid;
        allow update, delete: if false; // Vouches are immutable
      }

      match /metrics/{metricId} {
        allow read: if isSignedIn();
        allow write: if isOwner(uid);
      }
    }

    // Chapters - organizers manage
    match /chapters/{chapterId} {
      allow read: if true; // Public
      allow write: if isAdmin() || isOrganizerOfChapter(chapterId);

      function isOrganizerOfChapter(chapterId) {
        return isOrganizer() &&
          request.auth.uid in get(/databases/$(database)/documents/chapters/$(chapterId)).data.organizerUids;
      }

      match /cohorts/{cohortId} {
        allow read: if isSignedIn();
        allow write: if isAdmin() || isOrganizerOfChapter(chapterId);

        match /pods/{podId} {
          allow read: if isSignedIn();
          allow write: if isAdmin() || isOrganizerOfChapter(chapterId);
        }
      }

      match /sponsors/{sponsorId} {
        allow read: if isOrganizer() || isAdmin();
        allow write: if isAdmin() || isOrganizerOfChapter(chapterId);
      }
    }

    // Organizations - members manage
    match /organizations/{orgId} {
      allow read: if isSignedIn() && isMemberOfOrg(orgId);
      allow write: if isSignedIn() && isAdminOfOrg(orgId);

      function isMemberOfOrg(orgId) {
        return exists(/databases/$(database)/documents/organizations/$(orgId)/members/$(request.auth.uid));
      }

      function isAdminOfOrg(orgId) {
        return isMemberOfOrg(orgId) &&
          get(/databases/$(database)/documents/organizations/$(orgId)/members/$(request.auth.uid)).data.role == 'admin';
      }
    }

    // Agent actions - admin read, no client write
    match /agentActions/{actionId} {
      allow read: if isAdmin() || isOrganizer();
      allow write: if false; // Server-side only
    }

    // Notification preferences - own data
    match /notificationPreferences/{uid} {
      allow read, write: if isOwner(uid);
    }

    // Webhooks - server-side only
    match /webhookDeliveries/{deliveryId} {
      allow read: if isAdmin();
      allow write: if false;
    }

    // Default deny
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### Rules deployment

```bash
firebase deploy --only firestore:rules
```

Deployed via CI on merge to main (after rules test pass).

---

## 3.4 Indexes

`firestore.indexes.json`:

```json
{
  "indexes": [
    {
      "collectionGroup": "builders",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "chapterId", "order": "ASCENDING" },
        { "fieldPath": "cohortId", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "milestones",
      "queryScope": "COLLECTION_GROUP",
      "fields": [
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "publishedAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "evidence",
      "queryScope": "COLLECTION_GROUP",
      "fields": [
        { "fieldPath": "source", "order": "ASCENDING" },
        { "fieldPath": "capturedAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "notificationDeliveries",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "recipientBuilderId", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "notificationDeliveries",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "template", "order": "ASCENDING" },
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "agentActions",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "agentType", "order": "ASCENDING" },
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "sponsors",
      "queryScope": "COLLECTION_GROUP",
      "fields": [
        { "fieldPath": "stage", "order": "ASCENDING" },
        { "fieldPath": "nextFollowUp", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "employerMatches",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "score", "order": "DESCENDING" }
      ]
    }
  ],
  "fieldOverrides": []
}
```

### Index deployment

```bash
firebase deploy --only firestore:indexes
```

---

## 3.5 Authentication

### Providers

| Provider       | Status    | Use case                               |
| -------------- | --------- | -------------------------------------- |
| LinkedIn OAuth | Primary   | Builder sign-up, professional identity |
| Email/Password | Secondary | Backup, partner accounts               |
| Google OAuth   | v2        | Optional convenience                   |

### Custom claims

Set via Admin SDK in API routes:

```ts
await adminAuth.setCustomUserClaims(uid, {
  admin: true, // Platform admin
  organizer: true, // Chapter organizer
  partner: true, // Partner org member
  chapterId: "buffalo-flagship",
});
```

Claims propagate to client token on next refresh (force refresh on role change).

### Session management

- Firebase Auth token: 1 hour expiry, auto-refresh
- Session cookie: optional, for server-side auth in RSC
- Logout: revoke refresh token, clear client state

---

## 3.6 Storage

### Bucket structure

```
gs://buffalo-prod.appspot.com/
├── builders/{uid}/
│   ├── avatar.{ext}
│   ├── evidence/{evidenceId}.{ext}
│   └── exports/{exportId}.pdf
├── chapters/{chapterId}/
│   ├── logo.{ext}
│   └── assets/*
├── playbooks/{version}/*
└── temp/{uuid}.*  (auto-delete after 24h)
```

### Storage rules

`storage.rules`:

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {

    function isSignedIn() {
      return request.auth != null;
    }

    function isOwner(uid) {
      return request.auth.uid == uid;
    }

    // Builder uploads
    match /builders/{uid}/{allPaths=**} {
      allow read: if isSignedIn();
      allow write: if isOwner(uid) &&
        request.resource.size < 25 * 1024 * 1024 && // 25 MB
        request.resource.contentType.matches('image/.*|application/pdf');
    }

    // Chapter assets - organizer upload
    match /chapters/{chapterId}/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth.token.organizer == true;
    }

    // Temp - anyone can upload, auto-cleanup
    match /temp/{fileId} {
      allow read, write: if isSignedIn() &&
        request.resource.size < 25 * 1024 * 1024;
    }
  }
}
```

---

## 3.7 Backups

### Automated exports

Daily export to Cloud Storage via scheduled function:

```bash
gcloud firestore export gs://buffalo-backups/$(date +%Y-%m-%d)
```

Retention: 30 days (lifecycle policy on bucket).

### Point-in-time recovery

- Enable PITR in Firestore settings (7-day window).
- Restore: `gcloud firestore databases restore`

### Backup testing

Monthly: restore backup to test project, verify data integrity.

---

## 3.8 Monitoring

### Firestore metrics

- Read/write operations per collection
- Document size distribution
- Index usage and hot spots

### Alerts

| Metric                | Threshold  | Action                     |
| --------------------- | ---------- | -------------------------- |
| Read ops/min          | > 10,000   | Investigate query patterns |
| Write ops/min         | > 5,000    | Check for loops            |
| Failed security rules | > 100/hour | Possible attack            |
| Index not found       | Any        | Add missing index          |

### Dashboard

Firebase Console + custom Grafana dashboard pulling from Cloud Monitoring.

---

## 3.9 Error cases

| Scenario                           | Detection            | Response                    |
| ---------------------------------- | -------------------- | --------------------------- |
| Security rule blocks valid request | Client 403           | Review rules, add test case |
| Missing index                      | Firestore error      | Add to indexes.json, deploy |
| Quota exceeded                     | 429 errors           | Review usage, upgrade plan  |
| Backup fails                       | Cloud Function error | Alert, manual investigation |
| Auth token expired                 | Client error         | Trigger token refresh       |

---

## 3.10 Testing

### Rules unit tests

```ts
import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";

test("builder can read own data", async () => {
  const db = getFirestore({ uid: "alice" });
  await assertSucceeds(db.doc("builders/alice").get());
});

test("builder cannot read other builder evidence", async () => {
  const db = getFirestore({ uid: "alice" });
  await assertFails(db.doc("builders/bob/evidence/123").get());
});
```

Run against emulator in CI.

### Integration

- Full auth flow: sign up → token → claims → access
- Storage upload: file → rules check → URL generation

---

## 3.11 Estimate

| Area                     | Days |
| ------------------------ | ---- |
| Firestore security rules | 1.5  |
| Index configuration      | 0.5  |
| Storage rules            | 0.5  |
| Auth configuration       | 0.5  |
| Backup automation        | 0.5  |
| Monitoring setup         | 0.5  |

**Total: ~4 engineering-days**
