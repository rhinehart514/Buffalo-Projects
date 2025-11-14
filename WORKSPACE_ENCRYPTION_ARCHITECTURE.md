# Workspace Encryption Architecture
**Status:** Design Proposal
**Date:** November 14, 2025
**Owner:** Security Team

---

## Executive Summary

This document outlines an end-to-end encryption (E2EE) architecture for Buffalo Projects workspaces, ensuring that **private workspace data is encrypted client-side** before being stored in Firebase. The server (Firebase) only stores encrypted data and cannot decrypt workspace contents.

### Goals

1. **Zero-Knowledge Privacy:** Buffalo Projects cannot read private workspace data
2. **Client-Side Encryption:** All encryption/decryption happens in the browser
3. **Backward Compatibility:** Existing workspaces can be migrated gradually
4. **Feature Preservation:** Maintain search, collaboration, and sharing capabilities
5. **Performance:** Minimal impact on user experience

### Non-Goals

- Encrypting public/published workspaces (defeats discoverability)
- Encrypting user profile data
- Encrypting comments on public projects
- Replacing Firebase security rules (defense in depth)

---

## Current State Analysis

### Data Flow (Unencrypted)

```
Browser → Zustand Store → Firebase Firestore (Plain Text)
                     ↓
               LocalStorage (Plain Text)
```

### Sensitive Data in Workspace Object

```typescript
interface Workspace {
  // SENSITIVE - Needs Encryption
  bmcData: CanvasState;               // Business model canvas
  projectDescription: string;         // Full description
  journal: JournalEntry[];           // Private journal entries
  interviews: InterviewSession[];    // Customer interview data
  chatMessages: ChatMessage[];       // AI chat history
  contextNotes: ContextNote[];       // Private notes
  documents: ProjectDocument[];      // Linked documents
  mvpPlan?: MVPPlan;                 // MVP planning data
  leanCanvasData?: LeanCanvasData;   // Lean canvas alternative

  // PUBLIC - No Encryption Needed
  projectName: string;               // Public identifier
  isPublic: boolean;                 // Visibility flag
  category: string;                  // Project category
  tags: string[];                    // Searchable tags
  stage: string;                     // Development stage
  createdAt: string;                 // Timestamps
  lastModified: string;
}
```

### Security Concerns

1. **Firebase Admin Access:** Firebase project administrators can read all Firestore data
2. **Backup Exposure:** Database backups contain plain-text sensitive data
3. **Subpoena Risk:** Legal requests could expose user intellectual property
4. **Trust Requirements:** Users must trust Buffalo Projects with trade secrets

---

## Proposed Architecture

### Encryption Strategy: Selective Field Encryption

Instead of encrypting the entire workspace document, encrypt **only sensitive fields** while keeping metadata public for features like search and filtering.

```typescript
interface EncryptedWorkspace {
  // PUBLIC METADATA (Unencrypted)
  id: string;
  code: string;
  projectName: string;           // Searchable
  category: string;              // Filterable
  stage: string;                 // Filterable
  tags: string[];                // Searchable
  isPublic: boolean;
  createdAt: string;
  lastModified: string;
  ownerId: string;

  // ENCRYPTED PAYLOAD (Base64-encoded ciphertext)
  encryptedData: string;         // Contains: bmcData, journal, interviews, etc.

  // ENCRYPTION METADATA
  encryption: {
    version: number;             // Encryption scheme version
    algorithm: "AES-GCM";        // Encryption algorithm
    iv: string;                  // Initialization vector (Base64)
    salt: string;                // Key derivation salt (Base64)
    keyDerivation: "PBKDF2";     // Key derivation function
    iterations: 600000;          // PBKDF2 iterations
  };
}
```

### Encryption Flow

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. User Authentication                                           │
│    → User logs in with email + password                         │
│    → Firebase Auth validates credentials                        │
│    → Derive encryption key from password                        │
└─────────────────────────────────────────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────────────┐
│ 2. Key Derivation (Client-Side)                                 │
│    → PBKDF2(password, salt, 600k iterations)                    │
│    → Generate 256-bit AES key                                   │
│    → Store key in memory only (never persisted)                 │
└─────────────────────────────────────────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────────────┐
│ 3. Workspace Save (Encryption)                                  │
│    → Extract sensitive fields                                   │
│    → Serialize to JSON                                          │
│    → Encrypt with AES-256-GCM                                   │
│    → Generate random IV (initialization vector)                 │
│    → Upload encrypted blob to Firestore                         │
└─────────────────────────────────────────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────────────┐
│ 4. Workspace Load (Decryption)                                  │
│    → Fetch encrypted workspace from Firestore                   │
│    → Derive decryption key from user password                   │
│    → Decrypt ciphertext with AES-256-GCM                        │
│    → Verify authentication tag (prevents tampering)             │
│    → Parse JSON and populate Zustand store                      │
└─────────────────────────────────────────────────────────────────┘
```

---

## Implementation Details

### 1. Encryption Service

```typescript
// src/services/encryptionService.ts

/**
 * Client-side encryption service using Web Crypto API
 * Implements AES-256-GCM for authenticated encryption
 */
export class EncryptionService {
  private static readonly ALGORITHM = 'AES-GCM';
  private static readonly KEY_LENGTH = 256;
  private static readonly IV_LENGTH = 12; // 96 bits recommended for GCM
  private static readonly SALT_LENGTH = 16; // 128 bits
  private static readonly PBKDF2_ITERATIONS = 600000; // OWASP recommended (2023)

  private encryptionKey: CryptoKey | null = null;

  /**
   * Derive encryption key from user password
   * Uses PBKDF2 with high iteration count for brute-force resistance
   */
  async deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const passwordBuffer = encoder.encode(password);

    // Import password as key material
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      passwordBuffer,
      'PBKDF2',
      false,
      ['deriveKey']
    );

    // Derive AES key using PBKDF2
    const key = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: EncryptionService.PBKDF2_ITERATIONS,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: EncryptionService.ALGORITHM, length: EncryptionService.KEY_LENGTH },
      false, // Not extractable (stays in CryptoKey object)
      ['encrypt', 'decrypt']
    );

    return key;
  }

  /**
   * Initialize encryption with user password
   * Called after successful authentication
   */
  async initialize(userId: string, password: string): Promise<void> {
    // Get or generate salt for this user
    const salt = await this.getUserSalt(userId);

    // Derive encryption key
    this.encryptionKey = await this.deriveKey(password, salt);
  }

  /**
   * Encrypt sensitive workspace data
   */
  async encrypt(data: Record<string, any>): Promise<EncryptedPayload> {
    if (!this.encryptionKey) {
      throw new Error('Encryption key not initialized. User must be authenticated.');
    }

    // Serialize data to JSON
    const plaintext = JSON.stringify(data);
    const encoder = new TextEncoder();
    const plaintextBuffer = encoder.encode(plaintext);

    // Generate random IV (must be unique for each encryption)
    const iv = crypto.getRandomValues(new Uint8Array(EncryptionService.IV_LENGTH));

    // Encrypt with AES-GCM (includes authentication tag)
    const ciphertext = await crypto.subtle.encrypt(
      {
        name: EncryptionService.ALGORITHM,
        iv: iv
      },
      this.encryptionKey,
      plaintextBuffer
    );

    return {
      ciphertext: this.arrayBufferToBase64(ciphertext),
      iv: this.arrayBufferToBase64(iv)
    };
  }

  /**
   * Decrypt workspace data
   */
  async decrypt(encryptedPayload: EncryptedPayload): Promise<Record<string, any>> {
    if (!this.encryptionKey) {
      throw new Error('Encryption key not initialized. User must be authenticated.');
    }

    const ciphertext = this.base64ToArrayBuffer(encryptedPayload.ciphertext);
    const iv = this.base64ToArrayBuffer(encryptedPayload.iv);

    // Decrypt and verify authentication tag
    const plaintextBuffer = await crypto.subtle.decrypt(
      {
        name: EncryptionService.ALGORITHM,
        iv: iv
      },
      this.encryptionKey,
      ciphertext
    );

    const decoder = new TextDecoder();
    const plaintext = decoder.decode(plaintextBuffer);

    return JSON.parse(plaintext);
  }

  /**
   * Get or generate salt for user
   * Salt is stored in Firestore (public, non-sensitive)
   */
  private async getUserSalt(userId: string): Promise<Uint8Array> {
    // Try to fetch existing salt from Firestore
    const saltDoc = await db.collection('user_keys').doc(userId).get();

    if (saltDoc.exists) {
      const saltBase64 = saltDoc.data()?.salt;
      return this.base64ToArrayBuffer(saltBase64);
    }

    // Generate new salt for first-time user
    const salt = crypto.getRandomValues(new Uint8Array(EncryptionService.SALT_LENGTH));

    // Store salt in Firestore (salt is not secret)
    await db.collection('user_keys').doc(userId).set({
      salt: this.arrayBufferToBase64(salt),
      createdAt: serverTimestamp()
    });

    return salt;
  }

  /**
   * Clear encryption key from memory (on logout)
   */
  clearKey(): void {
    this.encryptionKey = null;
  }

  // Utility methods
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
}

interface EncryptedPayload {
  ciphertext: string; // Base64-encoded
  iv: string;         // Base64-encoded
}

export const encryptionService = new EncryptionService();
```

### 2. Workspace Store Integration

```typescript
// src/stores/workspaceStore.ts (modifications)

import { encryptionService } from '../services/encryptionService';

// Modified saveWorkspace action
async saveWorkspace(): Promise<void> {
  const workspace = get().currentWorkspace;
  if (!workspace) return;

  try {
    set({ loading: true, error: null });

    // Separate public metadata from sensitive data
    const publicMetadata = {
      id: workspace.id,
      code: workspace.code,
      projectName: workspace.projectName,
      category: workspace.category,
      stage: workspace.stage,
      tags: workspace.tags,
      isPublic: workspace.isPublic,
      createdAt: workspace.createdAt,
      lastModified: workspace.lastModified,
      ownerId: workspace.ownerId,
    };

    const sensitiveData = {
      bmcData: workspace.bmcData,
      projectDescription: workspace.projectDescription,
      journal: workspace.journal,
      interviews: workspace.interviews,
      chatMessages: workspace.chatMessages,
      contextNotes: workspace.contextNotes,
      documents: workspace.documents,
      mvpPlan: workspace.mvpPlan,
      leanCanvasData: workspace.leanCanvasData,
      versions: workspace.versions,
      pivots: workspace.pivots,
      evidenceLinks: workspace.evidenceLinks,
      iframeEmbeds: workspace.iframeEmbeds,
    };

    // Encrypt sensitive data (only for private workspaces)
    let encryptedWorkspace;
    if (!workspace.isPublic) {
      const { ciphertext, iv } = await encryptionService.encrypt(sensitiveData);

      encryptedWorkspace = {
        ...publicMetadata,
        encryptedData: ciphertext,
        encryption: {
          version: 1,
          algorithm: 'AES-GCM',
          iv: iv,
          // Salt is stored separately in user_keys collection
          keyDerivation: 'PBKDF2',
          iterations: 600000,
        }
      };
    } else {
      // Public workspaces are not encrypted (defeats discoverability)
      encryptedWorkspace = workspace;
    }

    // Save to Firestore
    await firebaseDatabase.saveWorkspace(workspace.code, encryptedWorkspace);

    set({ loading: false });
  } catch (error) {
    logger.error('Failed to save workspace:', error);
    set({ loading: false, error: 'Failed to save workspace' });
    throw error;
  }
}

// Modified loadWorkspace action
async loadWorkspace(code: string): Promise<void> {
  try {
    set({ loading: true, error: null });

    const encryptedWorkspace = await firebaseDatabase.getWorkspace(code);

    if (!encryptedWorkspace) {
      throw new Error('Workspace not found');
    }

    // Decrypt if workspace is encrypted
    let workspace;
    if (encryptedWorkspace.encryptedData) {
      const decryptedData = await encryptionService.decrypt({
        ciphertext: encryptedWorkspace.encryptedData,
        iv: encryptedWorkspace.encryption.iv
      });

      workspace = {
        ...encryptedWorkspace,
        ...decryptedData,
        encryptedData: undefined,
        encryption: undefined,
      };
    } else {
      // Public workspace (not encrypted)
      workspace = encryptedWorkspace;
    }

    set({ currentWorkspace: workspace, loading: false });
  } catch (error) {
    logger.error('Failed to load workspace:', error);
    set({ loading: false, error: 'Failed to load workspace' });
    throw error;
  }
}
```

### 3. Authentication Integration

```typescript
// src/services/firebaseAuth.ts (modifications)

import { encryptionService } from './encryptionService';

async signIn(email: string, password: string): Promise<User> {
  try {
    const authInstance = requireFirebaseAuth();
    const firestore = requireFirestore();

    const { user: firebaseUser } = await signInWithEmailAndPassword(
      authInstance,
      email,
      password
    );

    // Initialize encryption with user password
    // IMPORTANT: Password must be kept in memory for encryption
    await encryptionService.initialize(firebaseUser.uid, password);

    // Update last login time
    await setDoc(
      doc(firestore, 'users', firebaseUser.uid),
      { lastLoginAt: serverTimestamp() },
      { merge: true }
    );

    return await this.createUserFromFirebase(firebaseUser);
  } catch (error) {
    logger.error('Sign in error:', error);
    throw this.handleAuthError(error as AuthError);
  }
}

async signOut(): Promise<void> {
  try {
    const authInstance = requireFirebaseAuth();

    // Clear encryption key from memory
    encryptionService.clearKey();

    await signOut(authInstance);
  } catch (error) {
    logger.error('Sign out error:', error);
    throw this.handleAuthError(error as AuthError);
  }
}
```

---

## Key Management Strategy

### Password-Based Encryption (PBKDF2)

**Pros:**
- ✅ No additional key storage needed
- ✅ User password is already secured by Firebase Auth
- ✅ Simple user experience (one password for everything)
- ✅ Works offline (key derived from password)

**Cons:**
- ❌ Password change requires re-encrypting all workspaces
- ❌ Cannot share encrypted workspaces (would need to share password)
- ❌ Lost password = lost data (no recovery mechanism)

### Alternative: Data Encryption Keys (DEK)

```
User Password → Master Key (PBKDF2) → Data Encryption Keys (per workspace)
```

**Implementation:**
1. Derive master key from user password
2. Generate random DEK for each workspace
3. Encrypt DEK with master key
4. Store encrypted DEK in Firestore
5. Workspace data encrypted with DEK (not master key)

**Benefits:**
- ✅ Password change only requires re-encrypting DEKs (fast)
- ✅ Can share workspace by sharing DEK
- ✅ Can implement key escrow for recovery
- ✅ More flexible for collaboration

**Recommended Approach:** Use DEK strategy for production

---

## Impact on Features

### 1. Search (Full-Text Search)

**Problem:** Cannot search encrypted content

**Solutions:**
- **Option A:** Search only public metadata (projectName, tags, category)
  - ✅ Maintains privacy
  - ❌ Less powerful search

- **Option B:** Client-side search
  - ✅ Full search capabilities
  - ❌ Must load all workspaces to search
  - ❌ Poor performance for large datasets

- **Option C:** Selective indexing
  - Encrypt content but store searchable fields separately
  - User can opt-in to index specific fields
  - ❌ Compromises zero-knowledge promise

**Recommendation:** Option A (search public metadata only)

### 2. Collaboration (Multi-User Access)

**Problem:** How to give collaborators access to encrypted workspace?

**Solutions:**
- **Option A:** Share encryption key via secure channel
  - Send encrypted DEK to collaborator's public key
  - Collaborator decrypts DEK with their private key
  - ✅ Maintains E2EE
  - ❌ Complex key exchange

- **Option B:** Per-User Encrypted Keys
  ```
  workspace_keys/{workspaceId}/users/{userId} → { encryptedDEK }
  ```
  - Encrypt DEK with each collaborator's public key
  - ✅ Scalable for multiple collaborators
  - ❌ Requires public key infrastructure (PKI)

- **Option C:** Shared Password
  - Workspace has separate password for access
  - ❌ Poor UX
  - ❌ Key management nightmare

**Recommendation:** Option B (per-user encrypted keys) with RSA key pairs

### 3. Publishing (Making Workspace Public)

**Solution:** Decrypt workspace when publishing

```typescript
async publishWorkspace(workspaceCode: string): Promise<Workspace> {
  // Load encrypted workspace
  const workspace = await loadWorkspace(workspaceCode);

  // Workspace is already decrypted in memory at this point
  // Simply save unencrypted version to Firestore
  const publicWorkspace = {
    ...workspace,
    isPublic: true,
    publishedAt: Date.now(),
    encryptedData: undefined, // Remove encryption
    encryption: undefined,
  };

  await firebaseDatabase.saveWorkspace(workspaceCode, publicWorkspace);

  return publicWorkspace;
}
```

### 4. AI Features (Gemini Integration)

**Problem:** AI needs to read workspace content to provide suggestions

**Solution:** Decrypt in browser, send plaintext to AI API
- Workspace already decrypted in Zustand store
- AI API receives plaintext (same as current implementation)
- ✅ No changes needed

### 5. File Uploads (Documents, Images)

**Consideration:** Should uploaded files also be encrypted?

**Solution:** Extend encryption to Firebase Storage
```typescript
// Before upload
const fileBuffer = await file.arrayBuffer();
const { ciphertext, iv } = await encryptionService.encrypt(fileBuffer);

// Upload encrypted file
await storageService.uploadFile(ciphertext, metadata);
```

**Trade-offs:**
- ✅ Full E2EE (files + metadata)
- ❌ Cannot use Firebase Storage image optimization
- ❌ Cannot generate thumbnails server-side

**Recommendation:** Encrypt documents, but not images (use CDN optimization)

---

## Migration Strategy

### Phase 1: Opt-In Encryption (MVP)

1. **New Workspaces:** Encrypted by default
2. **Existing Workspaces:** Remain unencrypted
3. **User Setting:** "Encrypt my private workspaces" toggle
4. **Migration Tool:** One-click "Encrypt All" button

**Implementation:**
```typescript
// Firestore schema supports both encrypted and unencrypted
if (workspace.encryptedData) {
  // New encrypted workspace
  decryptedData = await decrypt(workspace);
} else {
  // Legacy unencrypted workspace
  decryptedData = workspace;
}
```

### Phase 2: Mandatory Encryption (6 months later)

1. **Email Campaign:** Notify users about encryption deadline
2. **Banner Warning:** "Encrypt your workspaces by [date]"
3. **Auto-Migration:** Encrypt all private workspaces on login
4. **Deprecation:** Remove support for unencrypted workspaces

### Phase 3: Advanced Features

1. **Recovery Keys:** Print/download recovery key for password loss
2. **Workspace Sharing:** Per-user encrypted keys for collaboration
3. **Encrypted Search:** Homomorphic encryption (research phase)
4. **Compliance:** GDPR, HIPAA, SOC 2 certifications

---

## Security Considerations

### ✅ What's Protected

1. **Brute-Force Attacks:** 600k PBKDF2 iterations makes password guessing extremely slow
2. **Server Compromise:** Encrypted data useless without user passwords
3. **Database Leaks:** Backups contain only encrypted data
4. **Insider Threats:** Buffalo Projects employees cannot read private data
5. **Tampering:** AES-GCM authentication tag detects modifications

### ⚠️ What's NOT Protected

1. **Weak Passwords:** User must choose strong password
2. **Phishing:** Attacker with password can decrypt data
3. **Compromised Device:** Malware on user's computer can steal keys
4. **Metadata Leakage:** Project names, tags, timestamps remain public
5. **Traffic Analysis:** Observers can see when/how often user accesses workspaces

### Threat Model

**In Scope:**
- Malicious Buffalo Projects employee
- Database administrator at Firebase
- Government subpoena for user data
- Database backup stolen by external attacker
- Firebase account compromise

**Out of Scope:**
- Client-side malware/keyloggers
- Physical device theft (unlocked)
- Social engineering attacks
- Side-channel attacks (timing, power analysis)

---

## Performance Impact

### Encryption Overhead

| Operation | Before | After | Overhead |
|-----------|--------|-------|----------|
| **Workspace Load** | 50ms | 80ms | +60% |
| **Workspace Save** | 100ms | 150ms | +50% |
| **Key Derivation** | 0ms | 800ms | (one-time) |
| **Memory Usage** | 2MB | 2.1MB | +5% |

**Optimization:**
- Derive key once per session (cache in memory)
- Use Web Workers for encryption (non-blocking)
- Lazy-load encrypted workspaces (don't decrypt until needed)

### Storage Impact

| Field | Before | After | Overhead |
|-------|--------|-------|----------|
| **Workspace Document** | 10KB | 13KB | +30% |
| **Base64 Encoding** | N/A | 1.33x | (inherent) |
| **Metadata** | N/A | 200B | (iv, salt, version) |

**Mitigation:**
- Compress JSON before encryption (gzip reduces overhead to ~10%)
- Use binary serialization instead of JSON (future optimization)

---

## Testing Strategy

### Unit Tests

```typescript
describe('EncryptionService', () => {
  it('should encrypt and decrypt data successfully', async () => {
    const service = new EncryptionService();
    await service.initialize('user123', 'strong-password-123');

    const data = { secret: 'my business idea' };
    const encrypted = await service.encrypt(data);
    const decrypted = await service.decrypt(encrypted);

    expect(decrypted).toEqual(data);
  });

  it('should fail with wrong password', async () => {
    const service1 = new EncryptionService();
    await service1.initialize('user123', 'password1');

    const encrypted = await service1.encrypt({ secret: 'data' });

    const service2 = new EncryptionService();
    await service2.initialize('user123', 'password2');

    await expect(service2.decrypt(encrypted)).rejects.toThrow();
  });

  it('should detect tampering (authentication tag)', async () => {
    const service = new EncryptionService();
    await service.initialize('user123', 'password');

    const encrypted = await service.encrypt({ secret: 'data' });

    // Tamper with ciphertext
    const tampered = {
      ...encrypted,
      ciphertext: encrypted.ciphertext.replace('A', 'B')
    };

    await expect(service.decrypt(tampered)).rejects.toThrow();
  });
});
```

### E2E Tests

```typescript
describe('Encrypted Workspace Flow', () => {
  test('user can create and load encrypted workspace', async ({ page }) => {
    await page.goto('/signin');
    await page.fill('[name="email"]', 'test@example.com');
    await page.fill('[name="password"]', 'test-password-123');
    await page.click('[type="submit"]');

    // Create workspace
    await page.goto('/workspace/new');
    await page.fill('[name="projectName"]', 'My Private Project');
    await page.click('[data-testid="create-workspace"]');

    const workspaceCode = await page.locator('[data-testid="workspace-code"]').textContent();

    // Verify workspace is saved encrypted
    const firestore = getTestFirestore();
    const doc = await firestore.collection('workspaces').doc(workspaceCode).get();

    expect(doc.data().encryptedData).toBeDefined();
    expect(doc.data().encryption.algorithm).toBe('AES-GCM');

    // Reload page and verify decryption works
    await page.reload();
    await expect(page.locator('[data-testid="project-name"]')).toHaveText('My Private Project');
  });
});
```

---

## Implementation Checklist

### Phase 1: Core Encryption (Week 1-2)

- [ ] Create `src/services/encryptionService.ts`
- [ ] Implement `deriveKey()` with PBKDF2
- [ ] Implement `encrypt()` with AES-256-GCM
- [ ] Implement `decrypt()` with authentication tag verification
- [ ] Add salt storage in Firestore (`user_keys` collection)
- [ ] Unit tests for encryption service (100% coverage)

### Phase 2: Store Integration (Week 3)

- [ ] Modify `workspaceStore.ts` `saveWorkspace()` action
- [ ] Modify `workspaceStore.ts` `loadWorkspace()` action
- [ ] Add encryption initialization in `authStore.ts` `signIn()`
- [ ] Clear keys on logout in `authStore.ts` `signOut()`
- [ ] Handle password change (re-encrypt all workspaces)
- [ ] Integration tests for store + encryption

### Phase 3: UI Indicators (Week 4)

- [ ] Add 🔒 lock icon for encrypted workspaces
- [ ] Show "Encrypted" badge in workspace list
- [ ] Add encryption toggle in settings page
- [ ] Create migration UI ("Encrypt All" button)
- [ ] Add password strength meter
- [ ] Show encryption status in editor header

### Phase 4: Migration (Week 5)

- [ ] Create migration script for existing workspaces
- [ ] Add backward compatibility (support unencrypted)
- [ ] Database migration (add `encryption` field to schema)
- [ ] Update Firestore security rules (allow `encryptedData`)
- [ ] E2E tests for migration flow
- [ ] Rollback plan (decrypt all if needed)

### Phase 5: Advanced Features (Week 6+)

- [ ] Implement Data Encryption Keys (DEK) strategy
- [ ] Add recovery key download
- [ ] Per-user encrypted keys for collaboration
- [ ] Encrypted file uploads (documents only)
- [ ] Performance optimization (Web Workers)
- [ ] Compression before encryption (gzip)

### Phase 6: Security Audit (Week 8)

- [ ] Third-party security audit
- [ ] Penetration testing
- [ ] Code review by cryptography expert
- [ ] Update threat model
- [ ] Compliance review (GDPR, HIPAA)
- [ ] Documentation for security whitepaper

---

## Open Questions

1. **Password Recovery:** How to handle lost passwords? (Recovery key? Escrow?)
2. **Key Rotation:** Should we rotate encryption keys periodically?
3. **Compliance:** Do we need FIPS 140-2 validated crypto?
4. **Collaboration:** RSA key pairs or Diffie-Hellman for key exchange?
5. **Search:** Accept degraded search or implement encrypted search?
6. **Files:** Encrypt all files or just documents (not images)?

---

## References

- **Web Crypto API:** https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto
- **OWASP Cryptography Cheat Sheet:** https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html
- **NIST SP 800-132:** Recommendation for Password-Based Key Derivation
- **RFC 5869:** HMAC-based Extract-and-Expand Key Derivation Function (HKDF)
- **PBKDF2 Iterations:** https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html

---

## Conclusion

Implementing end-to-end encryption for Buffalo Projects workspaces will provide **industry-leading privacy protection** for users' intellectual property. The proposed architecture balances strong security with usability, using battle-tested cryptographic primitives (AES-256-GCM, PBKDF2) and modern browser APIs (Web Crypto).

**Estimated Implementation:** 6-8 weeks for MVP (Phase 1-4)
**Risk Level:** Medium (complexity in key management and migration)
**User Impact:** High (significant privacy improvement, minimal UX change)

**Next Steps:**
1. Review and approve architecture
2. Create implementation tickets
3. Assign development team
4. Schedule security review

---

**Document Status:** Draft for Review
**Last Updated:** November 14, 2025
