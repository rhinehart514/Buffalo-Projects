# Private Project encryption

## Implemented scope

The owner-only `/app/private` collection encrypts Project names, notes, and links in the browser before syncing to `/api/builder/encrypted-projects`. It supports creation, reads, edits, deletion, recovery on another device, and optional trusted-device key storage. It does not fetch links, parse files, send content to AI, or create plaintext work-log entries.

This is a separate storage path. Legacy Projects remain unchanged and may contain server-readable data. Do not make a platform-wide claim that all Projects are end-to-end encrypted. File uploads, invitations, public publishing, and migration are not implemented for this collection.

## Key custody

- A recovery key contains 32 bytes generated using browser cryptographic randomness. It is downloaded by the user and confirmed before setup completes; it is never sent to the server.
- The recovery secret imports as a non-extractable HKDF key. SHA-256 HKDF derives independent AES-256-GCM keys with account identity in the salt and random Project identity in the derivation context.
- Each encryption uses a new random 96-bit nonce and a 128-bit authentication tag. Authenticated data binds the format version, Project ID, record ID, revision, and content type.
- The server retains an encrypted known-text key check. This lets a fresh device reject the wrong recovery key without transmitting it.
- Trusted-device storage is opt-in. IndexedDB stores a non-extractable CryptoKey, not the recovery string. “Lock & forget device” releases plaintext from the view and deletes that remembered key. Ordinary untrusted-device reloads require the recovery key again.
- Losing every trusted device and the recovery key makes the contents unrecoverable by Buffalo Projects. Account-password reset does not recover the encryption key.

## Persistence and authorization

The server receives a strict envelope of ciphertext, nonce, algorithm, and version, plus opaque Project/vault IDs and a revision. It can observe account identity, record count, revisions, ciphertext lengths, access times, and network metadata. These are not encrypted Project content.

Records live under `builders/{uid}/encryptedSync/v1/projects/{uuid}`. The authenticated UID comes from a verified session, never from a request-body owner field. Firestore client rules deny direct reads and writes. Server transactions also check that the owner account remains available before mutation. Initialization cannot overwrite an existing key check. Writes and deletion require the current revision; stale writes fail with 409. Normal responses use `private, no-store`.

The current collection has a 100-record ceiling and a 700,000-character ciphertext ceiling per record. The UI accepts a 200-character name, 50,000-character note, and 10,000-character links field. This initial text-only format does not accept attachments.

Session recording is disabled in analytics initialization. The private surface is additionally marked as sensitive and excluded from autocapture. No plaintext, keys, or request bodies are logged by this boundary.

## Trust limits and remaining work

Browser cryptography protects stored content from being decrypted with server-held secrets. It still trusts the delivered application code, browser, device, and dependencies. A compromised device, XSS, or malicious application update can access plaintext while unlocked. This is not a claim of protection against a maliciously modified web client, metadata confidentiality, or rollback resistance against a malicious server.

Before a broader rollout:

1. Resolve the concurrently edited legacy intake entry point; it must not send private content to the smart parser under an end-to-end encryption promise.
2. Design explicit client-side migration. Encrypt every private field, work entry, filename, and attachment, and identify derived records and retained backups before claiming legacy plaintext is gone.
3. Add encrypted attachment transport and authenticated collaborator key distribution, recipient verification, revocation semantics, and key rotation before enabling those features.
4. Keep publication separate: users must review the exact plaintext they intentionally release. Do not change a private record's flag and expose its contents automatically.
5. Obtain an independent security review of the full workflow before making a broad “fully encrypted” product claim.

## Verification

Unit tests cover full-record round trips, wrong keys, tampered nonces/ciphertexts, project/record/revision/type substitution, non-extractable keys, fresh nonces, recovery across instances, account-separated derivation, strict schemas, unauthenticated access, stale writes, account separation, deletion, and bounded request bodies.

A dedicated local Firebase emulator account was used in the T3 Code browser. Save and recovery after reload were exercised with synthetic content. Outgoing requests and the actual emulator records contained ciphertext, not the test title, note, or link. The real API rejected a stale write with 409 and a plaintext field with 400. No production Project data was migrated during this work.

Cryptographic primitives follow the [W3C Web Cryptography API](https://www.w3.org/TR/WebCryptoAPI/). Passing these tests is not an independent security audit.
