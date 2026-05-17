# 05 · Secrets

> Secrets management, encryption keys, rotation procedures, and access control.

## Purpose

Secrets (API keys, tokens, encryption keys) are the keys to the kingdom. This spec covers how secrets are stored, accessed, rotated, and audited. Goal: no plaintext secrets in code, logs, or error messages. Ever.

## Dependencies

- `01-environments.md` — environment variable configuration
- `02-cicd.md` — deployment pipeline
- Vercel project configured
- Firebase project configured

---

## 5.1 Secret categories

### API keys (external services)

| Secret                     | Service   | Scope             | Rotation           |
| -------------------------- | --------- | ----------------- | ------------------ |
| `ANTHROPIC_API_KEY`        | Anthropic | LLM calls         | Manual, yearly     |
| `RESEND_API_KEY`           | Resend    | Email             | Manual, yearly     |
| `TWILIO_AUTH_TOKEN`        | Twilio    | SMS               | Manual, yearly     |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash   | Rate limit, queue | Manual, yearly     |
| `POSTHOG_API_KEY`          | PostHog   | Analytics         | Manual, yearly     |
| `SENTRY_DSN`               | Sentry    | Error tracking    | Never (public DSN) |

### OAuth client secrets

| Secret                    | Service        | Scope            | Rotation       |
| ------------------------- | -------------- | ---------------- | -------------- |
| `LINKEDIN_CLIENT_SECRET`  | LinkedIn OAuth | Auth             | Manual, yearly |
| `GITHUB_APP_PRIVATE_KEY`  | GitHub App     | Evidence sync    | Manual, yearly |
| `SQUARE_CLIENT_SECRET`    | Square OAuth   | Revenue evidence | Manual, yearly |
| `INSTAGRAM_CLIENT_SECRET` | Instagram/Meta | Social evidence  | Manual, yearly |

### Firebase credentials

| Secret                       | Service        | Scope               | Rotation       |
| ---------------------------- | -------------- | ------------------- | -------------- |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Firebase Admin | Server-side DB/auth | Manual, yearly |

### Encryption keys

| Secret                 | Purpose                      | Rotation          |
| ---------------------- | ---------------------------- | ----------------- |
| `TOKEN_ENCRYPTION_KEY` | Encrypt OAuth tokens at rest | Versioned, yearly |
| `WEBHOOK_SIGNING_KEY`  | Sign/verify webhook payloads | Manual, yearly    |

---

## 5.2 Storage

### Vercel Environment Variables

Primary storage for all runtime secrets.

```
Vercel Dashboard → Project → Settings → Environment Variables
```

Configuration:

- **Production:** Full secrets for `buffalo.build`
- **Preview:** Same secrets (or sandboxed variants)
- **Development:** Not set (use local `apps/web/.env.local`)

### Vercel integration storage

For Upstash, some secrets auto-populate via Vercel integrations.

### Local development

`apps/web/.env.local` (git-ignored):

```bash
# Copy from team password manager or Vercel
ANTHROPIC_API_KEY=sk-ant-...
TOKEN_ENCRYPTION_KEY=...
```

Never commit `apps/web/.env.local`. Never share local secrets via Slack/email.

---

## 5.3 Access control

### Who can access secrets

| Role          | Can view     | Can edit | Audit    |
| ------------- | ------------ | -------- | -------- |
| Vercel Owner  | All          | All      | Yes      |
| Vercel Admin  | All          | All      | Yes      |
| Vercel Member | No           | No       | No       |
| GitHub (CI)   | Runtime only | No       | Via logs |

### Principle of least privilege

- Developers don't need raw secrets for most work (emulator).
- CI gets secrets at runtime, never logs them.
- Production secrets stay in Vercel, not local machines.

### Auditing

- Vercel audit log: who changed which env var, when.
- Review quarterly for unauthorized changes.

---

## 5.4 Token encryption

OAuth tokens from GitHub, Square, Instagram stored encrypted.

### Implementation

`apps/web/src/lib/tokenEncryption.ts`:

```ts
import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

const ALGORITHM = "aes-256-gcm";
const KEY = Buffer.from(process.env.TOKEN_ENCRYPTION_KEY!, "hex");

export interface EncryptedToken {
  ciphertext: string; // base64
  iv: string; // base64
  authTag: string; // base64
  version: number; // key version
}

export function encryptToken(plaintext: string): EncryptedToken {
  const iv = randomBytes(16);
  const cipher = createCipheriv(ALGORITHM, KEY, iv);

  let ciphertext = cipher.update(plaintext, "utf8", "base64");
  ciphertext += cipher.final("base64");

  return {
    ciphertext,
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
    version: 1,
  };
}

export function decryptToken(encrypted: EncryptedToken): string {
  const decipher = createDecipheriv(
    ALGORITHM,
    KEY,
    Buffer.from(encrypted.iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(encrypted.authTag, "base64"));

  let plaintext = decipher.update(encrypted.ciphertext, "base64", "utf8");
  plaintext += decipher.final("utf8");

  return plaintext;
}
```

### Key versioning

For rotation without downtime:

```ts
const KEYS = {
  1: Buffer.from(process.env.TOKEN_ENCRYPTION_KEY_V1!, "hex"),
  2: Buffer.from(process.env.TOKEN_ENCRYPTION_KEY_V2!, "hex"),
};
const CURRENT_VERSION = 2;

function decryptToken(encrypted: EncryptedToken): string {
  const key = KEYS[encrypted.version];
  if (!key) throw new Error(`Unknown key version: ${encrypted.version}`);
  // ... decrypt with correct key
}
```

---

## 5.5 Rotation procedures

### API key rotation

1. Generate new key in provider dashboard.
2. Add new key to Vercel as `{SERVICE}_API_KEY_NEW`.
3. Deploy code that tries new key, falls back to old.
4. Verify new key works in production.
5. Remove old key from Vercel.
6. Revoke old key in provider dashboard.

### Encryption key rotation

1. Generate new 32-byte key: `openssl rand -hex 32`
2. Add to Vercel as `TOKEN_ENCRYPTION_KEY_V{n+1}`.
3. Update `CURRENT_VERSION` in code.
4. Deploy. New tokens encrypted with new key.
5. Run migration to re-encrypt existing tokens:
   ```ts
   // apps/web/scripts/migrations/rotate-token-key.ts
   for each builder with encrypted tokens:
     decrypt with old key
     encrypt with new key
     save
   ```
6. Verify all tokens on new version.
7. Remove old key from Vercel.

### OAuth client secret rotation

1. Create new secret in provider (LinkedIn, GitHub, etc.).
2. Update in Vercel.
3. Deploy.
4. Verify OAuth flow works.
5. Delete old secret in provider.

---

## 5.6 Webhook secrets

### Inbound webhook verification

Each provider has its own signing mechanism:

```ts
// GitHub
import { verify } from "@octokit/webhooks-methods";
const isValid = await verify(secret, payload, signature);

// Twilio
import twilio from "twilio";
const isValid = twilio.validateRequest(authToken, signature, url, params);

// Resend
import { Webhook } from "svix";
const wh = new Webhook(secret);
wh.verify(payload, headers);
```

### Outbound webhook signing

For webhooks we send (e.g., to partners):

```ts
import { createHmac } from "crypto";

function signPayload(payload: string): string {
  return createHmac("sha256", process.env.WEBHOOK_SIGNING_KEY!)
    .update(payload)
    .digest("hex");
}

// Include in header: X-Buffalo-Signature: sha256={signature}
```

---

## 5.7 Secret hygiene

### Never log secrets

```ts
// BAD
console.log("API key:", apiKey);
console.log("Request:", JSON.stringify(req.body)); // might contain tokens

// GOOD
console.log("Request to:", endpoint);
console.log("Builder:", builderId);
```

### Never include in error messages

```ts
// BAD
throw new Error(`Auth failed with key ${apiKey.slice(0, 8)}...`);

// GOOD
throw new Error("Auth failed: invalid API key");
```

### Never commit

`.gitignore`:

```
apps/web/.env.local
apps/web/.env.*.local
*.pem
*-credentials.json
```

Pre-commit hook checks for patterns:

```bash
# .husky/pre-commit
if git diff --cached | grep -E "(sk-ant-|AKIA|ghp_|sq0|EAA)" ; then
  echo "Possible secret in commit. Aborting."
  exit 1
fi
```

---

## 5.8 Incident response

### Secret exposed

1. **Immediate:** Revoke the secret in provider dashboard.
2. **Generate:** Create new secret.
3. **Deploy:** Update Vercel, redeploy.
4. **Audit:** Check logs for unauthorized use.
5. **Report:** If user data accessed, follow breach notification procedures.

### Timeline

- Revocation: < 15 minutes from discovery
- New secret deployed: < 1 hour
- Audit complete: < 24 hours

---

## 5.9 Error cases

| Scenario                  | Detection                   | Response                              |
| ------------------------- | --------------------------- | ------------------------------------- |
| Secret missing at startup | Env validation fails        | Build fails, deploy blocked           |
| Secret expired            | Provider 401                | Alert, manual rotation                |
| Decryption fails          | Crypto error                | Check key version, may need migration |
| Secret in logs            | Log review, secret scanning | Rotate immediately, audit access      |

---

## 5.10 Testing

### Unit

- Encryption/decryption round-trip works.
- Decryption with wrong key fails cleanly.
- Webhook signature verification correct.

### Integration

- Missing env var blocks startup.
- Encrypted token stores and retrieves correctly.

### Manual checklist

- [ ] All required secrets set in Vercel
- [ ] Local `apps/web/.env.local` works with emulator
- [ ] Pre-commit hook catches test secret patterns
- [ ] Rotation runbook documented and tested

---

## 5.11 Compliance

- **SOC 2:** Secrets encrypted at rest (Vercel), access logged.
- **GDPR:** Encryption keys allow pseudonymization.
- **PCI:** No card data stored; Square handles tokenization.

---

## 5.12 Estimate

| Area                              | Days |
| --------------------------------- | ---- |
| Token encryption implementation   | 0.5  |
| Key versioning + rotation scripts | 0.5  |
| Webhook signing/verification      | 0.5  |
| Pre-commit hook + hygiene checks  | 0.25 |
| Documentation + runbooks          | 0.25 |

**Total: ~2 engineering-days**
