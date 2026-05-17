// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EVIDENCE STORAGE SERVICE
// Thin wrapper around Firebase Admin Storage for evidence uploads
// (manual photos, SMS media, inbound email attachments).
// Bucket path convention: builders/{uid}/evidence/{uuid}.{ext}
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import crypto from "node:crypto";

import { getStorage } from "firebase-admin/storage";

import { getFirebaseConfig } from "@/utils/env";

function bucket() {
  const bucketName = getFirebaseConfig().storageBucket;
  if (!bucketName) {
    throw new Error("FIREBASE_STORAGE_BUCKET not configured");
  }
  return getStorage().bucket(bucketName);
}

export interface UploadEvidenceInput {
  builderId: string;
  /** Raw file bytes. */
  buffer: Buffer;
  /** Claimed MIME type from client (validated via magic bytes elsewhere). */
  contentType: string;
  /** Original filename (used for extension only; sanitized). */
  originalName?: string;
}

export interface UploadEvidenceResult {
  storagePath: string;
  publicUrl: string;
  bytes: number;
}

export async function uploadEvidence(
  input: UploadEvidenceInput,
): Promise<UploadEvidenceResult> {
  const ext = extractExtension(input.originalName, input.contentType);
  const uuid = crypto.randomUUID();
  const storagePath = `builders/${input.builderId}/evidence/${uuid}${ext}`;
  const file = bucket().file(storagePath);
  await file.save(input.buffer, {
    contentType: input.contentType,
    resumable: false,
    metadata: {
      metadata: {
        builderId: input.builderId,
      },
    },
  });
  // Firebase public URL format (no signed-URL expiry here).
  const publicUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket().name}/o/${encodeURIComponent(storagePath)}?alt=media`;
  return { storagePath, publicUrl, bytes: input.buffer.length };
}

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "application/pdf": ".pdf",
};

function extractExtension(originalName?: string, contentType?: string): string {
  if (originalName) {
    const m = originalName.match(/\.([a-z0-9]{1,6})$/i);
    if (m) {
      return `.${m[1]!.toLowerCase()}`;
    }
  }
  if (contentType && EXT_BY_MIME[contentType]) {
    return EXT_BY_MIME[contentType];
  }
  return "";
}

/**
 * Magic-byte detection — reject polyglot uploads whose claimed MIME
 * doesn't match the file signature.
 */
export function detectMimeFromMagicBytes(buffer: Buffer): string | null {
  if (buffer.length < 4) {
    return null;
  }
  const b0 = buffer[0];
  const b1 = buffer[1];
  const b2 = buffer[2];
  const b3 = buffer[3];
  // JPEG: FF D8 FF
  if (b0 === 0xff && b1 === 0xd8 && b2 === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47
  if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47) {
    return "image/png";
  }
  // GIF: 47 49 46 38
  if (b0 === 0x47 && b1 === 0x49 && b2 === 0x46 && b3 === 0x38) {
    return "image/gif";
  }
  // WEBP: 52 49 46 46 ... 57 45 42 50
  if (
    b0 === 0x52 &&
    b1 === 0x49 &&
    b2 === 0x46 &&
    b3 === 0x46 &&
    buffer.length > 11 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "image/webp";
  }
  // PDF: 25 50 44 46
  if (b0 === 0x25 && b1 === 0x50 && b2 === 0x44 && b3 === 0x46) {
    return "application/pdf";
  }
  return null;
}
