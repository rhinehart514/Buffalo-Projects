# 02 · Auth & RBAC

> Roles, custom claims, verifyRole patterns, Firestore rules. Every endpoint passes through here.

## Purpose

Define who can do what. Single place that maps "this user + this request" to "allow or deny." Every API handler and every Firestore rule derives from the roles specified here.

## Dependencies

- Firebase Auth (existing, LinkedIn OAuth + email/password)
- `apps/web/src/lib/roleAuth.ts` (existing — extend, don't replace)
- `apps/web/src/lib/adminAuth.ts` (existing admin helpers)
- `firestore.rules` (enforce)
- Custom claims on Firebase Auth tokens

## Roles

Seven roles. Users can hold multiple simultaneously.

| Role                 | Who                                  | Source of truth                                                                 | Scope                                                                |
| -------------------- | ------------------------------------ | ------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `builder`            | Every authenticated user by default  | Firebase Auth user exists + `builders/{uid}` doc                                | Own profile + subcollections                                         |
| `pod-lead`           | Appointed per-cohort by an organizer | `Builder.role === 'pod-lead'` + `Pod.leadId`                                    | Own pod (read pod members' public work)                              |
| `organizer`          | Chapter operators                    | `Chapter.organizerUids` contains UID                                            | Chapter admin — all cohorts, pods, sponsors, partners within chapter |
| `partner-university` | University career services           | `Organization.type === 'university'` AND `Organization.memberUids` contains UID | Read roster for their school; read outcomes                          |
| `partner-employer`   | Employer recruiting                  | `Organization.type === 'employer'` AND `Organization.memberUids` contains UID   | Search public candidates; request intros                             |
| `sponsor`            | Sponsor contacts (limited access)    | `Sponsor.contactEmail` matches Firebase Auth email; `stage === 'paid'`          | View own agreement; view cohort roster (if bundled)                  |
| `admin`              | Staff                                | Env allowlist `ADMIN_EMAILS` OR `Builder.role === 'admin'`                      | Everything                                                           |

## Identity flow

### Sign-in

1. User signs in via Firebase Auth (LinkedIn OAuth preferred; email/password fallback).
2. On first sign-in, cloud function or server action creates `builders/{uid}` doc with defaults:
   - `chapterId: 'buffalo-flagship'`
   - `role: 'builder'`
   - `mode: 'solo'`
   - `privacy: 'private'` (public flip is deliberate)
3. LinkedIn OAuth yields profile basics — prefill `name`, `avatarUrl`, `email`, `linkedinUrl`.

### Token verification

Every API handler calls `decodeBearer(request)` (see `apps/web/src/lib/roleAuth.ts`). Pattern:

```ts
// apps/web/app/api/some/resource/route.ts
import { requireAuth, requireRole } from "@/lib/roleAuth";

export async function GET(request: Request) {
  const decoded = await requireAuth(request);
  if (!decoded) return unauthorized();
  // ...
}

export async function POST(request: Request) {
  const decoded = await requireRole(request, "organizer", {
    chapterId: params.chapter,
  });
  if (!decoded) return forbidden();
  // ...
}
```

## `apps/web/src/lib/roleAuth.ts` — extend existing

Current file exports `verifyRole(request, 'employer' | 'university')`. Rewrite signature to be role-aware + scope-aware while keeping backward compatibility with existing callers:

```ts
export type RoleKey =
  | "builder"
  | "pod-lead"
  | "organizer"
  | "partner-university"
  | "partner-employer"
  | "sponsor"
  | "admin";

export interface RoleScope {
  chapterId?: string; // for organizer / sponsor
  cohortId?: string; // for organizer / pod-lead
  podId?: string; // for pod-lead
  organizationId?: string; // for partner / sponsor
  builderId?: string; // for self-access checks
}

export async function decodeBearer(
  request: Request,
): Promise<DecodedIdToken | null>;

export async function requireAuth(
  request: Request,
): Promise<DecodedIdToken | null>;

export async function requireRole(
  request: Request,
  role: RoleKey,
  scope?: RoleScope,
): Promise<DecodedIdToken | null>;

// Keep existing signature for backward compat during migration:
// Maps 'employer' -> 'partner-employer', 'university' -> 'partner-university'
export async function verifyRole(
  request: Request,
  role: "employer" | "university",
): Promise<DecodedIdToken | null>;
```

### Role-check logic per role

```
admin
  → env allowlist ADMIN_EMAILS
  → OR builders/{uid}.role === 'admin'

organizer (scope.chapterId required)
  → chapters/{scope.chapterId}.organizerUids contains uid
  → OR admin

pod-lead (scope.podId required)
  → cohorts/{cohortId}/pods/{podId}.leadId === uid
  → OR organizer on the cohort's chapter
  → OR admin

partner-university (scope.organizationId optional — omitted = any)
  → organizations.{type: 'university', memberUids contains uid}
  → (if orgId provided, must match)
  → OR env allowlist UNIVERSITY_EMAILS
  → OR admin

partner-employer (scope.organizationId optional — omitted = any)
  → organizations.{type: 'employer', memberUids contains uid}
  → (if orgId provided, must match)
  → OR env allowlist EMPLOYER_EMAILS
  → OR admin

sponsor (scope.chapterId required)
  → chapters/{scope.chapterId}/sponsors where contactEmail === decoded.email AND stage === 'paid'
  → OR organizer on that chapter
  → OR admin

builder (scope.builderId optional — omitted = self)
  → if builderId provided: uid === builderId
  → else: always true for any authenticated user
```

## Custom claims (Firebase Auth)

Set claims on token to speed up hot-path role checks without extra Firestore reads. Updated nightly and on role changes.

Claim shape:

```ts
{
  admin?: boolean;
  organizerOf?: string[];         // chapter IDs
  podLeadOf?: string[];           // pod IDs
  partnerUniversityOf?: string[]; // org IDs
  partnerEmployerOf?: string[];   // org IDs
  chapterId: string;              // home chapter (for most reads)
}
```

Setter: `apps/web/src/services/authClaimsService.ts` (NEW). Functions:

- `grantOrganizerRole(uid, chapterId)` — updates `chapters/{chapterId}.organizerUids`, then refreshes claims via `adminAuth.setCustomUserClaims`.
- `revokeOrganizerRole(uid, chapterId)` — same, inverse.
- `refreshClaims(uid)` — recompute all claims from Firestore and write them.
- Scheduled job (daily) refreshes claims for any user whose underlying Firestore membership changed.

**Token latency:** after a claim change, the user must refresh their token (`user.getIdToken(true)`) to see new claims. Client-side: after any role-change server action, instruct the UI to call `getIdToken(true)` before the next authed request.

## Firestore security rules

`firestore.rules` enforces defense-in-depth. Rules are the contract of last resort; API handlers are the first layer but rules catch everything the handlers miss.

### Helpers

```js
// firestore.rules
function isSignedIn() {
  return request.auth != null;
}
function uid() {
  return request.auth.uid;
}
function hasClaim(name) {
  return request.auth.token[name] == true;
}
function isAdmin() {
  return hasClaim("admin");
}
function isOrganizer(chapterId) {
  return chapterId in (request.auth.token.organizerOf || []);
}
function isSelf(builderId) {
  return uid() == builderId;
}
function isPublic(doc) {
  return doc.data.privacy == "public";
}
```

### Collection-by-collection rules (summary — see `firestore.rules` for full)

```
builders/{uid}
  read: isPublic(resource) || isSelf(uid) || isAdmin()
         || isOrganizer(resource.data.chapterId)
         || (partner role matching domain)
  create: isSelf(uid)
  update: isSelf(uid) || isAdmin()
  delete: isAdmin()

builders/{uid}/projects/{projectId}
  read: parent Builder is readable
  write: isSelf(uid) || isAdmin()

builders/{uid}/milestones/{milestoneId}
  read: parent Builder is readable
  write: isSelf(uid) || isAdmin()
         // Note: `publishedAt` can only transition null -> timestamp once; enforced in rule.

builders/{uid}/workEntries/{entryId}
  read: isSelf(uid) || isAdmin()
        || (isOrganizer(parentBuilder.chapterId) && parentBuilder.cohortId != null)
  write: serverOnly (no client writes; webhooks write via adminDb)

builders/{uid}/metrics/{metricId}
  read: same as parent Builder (public if builder is public)
  write: isSelf(uid) || isAdmin()
         // webhooks and agents write via adminDb — admin SDK bypasses rules

builders/{uid}/evidenceSources/{sourceId}
  read: isSelf(uid) || isAdmin()       // tokens never accessible client-side
  write: serverOnly

chapters/{chapterId}
  read: isSignedIn()
  write: isOrganizer(chapterId) || isAdmin()

chapters/{chapterId}/sponsors/{sponsorId}
  read: isOrganizer(chapterId) || isAdmin() || (uid matches sponsor.contactEmail)
  write: isOrganizer(chapterId) || isAdmin()

cohorts/{cohortId}
  read: isSignedIn()
  write: isOrganizer(resource.data.chapterId) || isAdmin()

cohorts/{cohortId}/pods/{podId}
  read: isSignedIn()
  write: isOrganizer(parentCohort.chapterId) || isAdmin()

agentActions/{actionId}
  read: (isSelf(invokedFor.builderId) || isOrganizer(invokedFor.chapterId) || isAdmin())
        AND !resource.data.contains_sensitive_input
  write: serverOnly

verifierFlags/{flagId}
  read: isOrganizer(resource.data.chapterId) || isAdmin() || isSelf(resource.data.builderId)
  write: serverOnly

webhookDeliveries/{id}
  read: isAdmin()
  write: serverOnly

vouches/{vouchId}
  read: vouch's target builder is readable
  create: token-based (anonymous endpoint validates token and writes via adminDb)
  update/delete: isAdmin()

organizations/{orgId}
  read: isSignedIn()
  write: isAdmin()

partnerAgreements/{agreementId}
  read: isAdmin() || partner member || organizer of chapterId
  write: isAdmin() || organizer of chapterId

employerMatches/{matchId}
  read: isSelf(resource.data.builderId)
        || partner-employer of resource.data.partnerId
        || isOrganizer(matchedBuilder.chapterId)
        || isAdmin()
  write: serverOnly

inboundMessages/{messageId}
  read: isAdmin()
  write: serverOnly
```

## API rate limiting

Every authenticated API route passes through Upstash rate limiter. Limits (per uid per minute unless noted):

| Endpoint class                    | Limit                                       |
| --------------------------------- | ------------------------------------------- |
| Read (GET)                        | 120                                         |
| Write (POST/PUT/PATCH/DELETE)     | 30                                          |
| Agent invocation                  | 10                                          |
| Evidence OAuth callback           | 5 per hour                                  |
| Vouch submission (public, per IP) | 5 per hour                                  |
| Webhook inbound                   | unlimited (signatures gate; internal usage) |
| Admin endpoints                   | 60                                          |

Service: `apps/web/src/lib/rateLimit.ts` (extend existing). Pattern:

```ts
const limiter = getLimiter("api.builder.write"); // cached Upstash RateLimit instance
const { success, reset } = await limiter.limit(decoded.uid);
if (!success)
  return new NextResponse("Too many requests", {
    status: 429,
    headers: { "Retry-After": String(reset) },
  });
```

## Auth for public endpoints

Some endpoints must work without auth (public builder page, vouch submission, opportunity browsing, cohort showcase). Safeguards:

1. **Public reads** go straight to Firestore with security rules enforcing visibility (no bypass).
2. **Public writes** (vouch submission) require:
   - Token-based access (pre-generated `vouchToken` owned by the builder; redeemable once).
   - Per-IP rate limit.
   - Captcha check on submit (Turnstile) — new in v1.
3. **Never** return sensitive fields in public read payloads — strip at service layer (see `stripForEmployer()` pattern in existing `/api/employer/candidates/route.ts`).

## Impersonation & admin actions

- Admins can read any data. Admins cannot write as another user (no impersonation).
- Admin actions are logged to `adminActions/{id}` (NEW lightweight collection) — who did what, when, target.
- Implementation: wrap the admin API layer in an `auditAdminAction(decoded, action, target)` helper.

## OAuth token security

All third-party access tokens (GitHub, Square, Instagram, GBP, LinkedIn, Substack where applicable):

1. Received via OAuth callback server-side.
2. Encrypted via `encryptToken()` from `apps/web/src/lib/tokenEncryption.ts` before write.
3. Stored in `builders/{uid}/evidenceSources/{provider}.encryptedAccessToken` (subcollection has stricter rules than parent).
4. Decrypted **only** at use-time server-side, never returned to client.
5. On refresh: decrypt, refresh via provider, re-encrypt, write back.
6. Encryption key is rooted in `TOKEN_ENCRYPTION_KEY` env (derivation chain: env → KDF → per-user salt).

## Testing

### Unit

- Every `requireRole` scope combination has a test with allow + deny cases.
- Every Firestore rule has `@firebase/rules-unit-testing` assertions (authenticated vs unauthenticated, correct role vs wrong role, correct chapter vs wrong chapter).

### Integration

- Role-change flow: grant organizer → refresh token → hit organizer-only endpoint → succeed. Revoke → retry → 403.
- Token expiry: expired Firebase token → 401 with `code: AUTH_EXPIRED`.
- Rate limiter: 31 consecutive writes → 429 on 31st.

### Adversarial

- Forged Bearer token (wrong signature) → 401.
- Organizer from chapter A tries to mutate chapter B's cohort → 403 at handler, 403 at rules.
- Builder tries to set `role: 'admin'` on own doc → rejected by rule (only admins may write `role`).

## Migration

- Update `roleAuth.ts` signature additively (new functions, keep old `verifyRole`).
- Deploy claim-setter service + nightly refresh job.
- Mass-seed claims for existing admins/organizers (one-off script
  `apps/web/scripts/seed-auth-claims.mjs`).
- Update `firestore.rules` in a single deploy with emulator testing first.

## Estimate

- `roleAuth.ts` extension + unit tests: **1 day**
- Claim setter + refresh job: **1 day**
- Firestore rules rewrite + tests: **2 days**
- Rate limiter integration across new endpoints: **1 day**
- OAuth token encryption audit (verify new sources follow pattern): **0.5 day**

**Total: ~5.5 engineering-days**
