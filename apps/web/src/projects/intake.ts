"use client";

import {
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
  type FirebaseStorage,
} from "firebase/storage";

import { getIdToken } from "@/lib/http/getIdToken";
import type { ParsedArtifact } from "@/services/artifacts/contract";
import { storage } from "@/services/firebase";
import { logger } from "@/utils/logger";

export async function createProjectFromArtifact(
  artifact: ParsedArtifact,
  extras?: { coverImageUrl?: string },
) {
  const token = await getIdToken();
  if (!token) {
    return { error: "Sign in required." };
  }
  const isGithub = artifact.type === "github";
  const title = artifact.title?.trim() || "Untitled project — give it a name";
  const res = await fetch("/api/builder/projects", {
    method: "POST",
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title,
      description: artifact.description?.trim() || undefined,
      githubRepoUrl: isGithub ? artifact.sourceUrl : undefined,
      projectUrl: !isGithub ? artifact.sourceUrl : undefined,
      privacy: "private",
      primarySkills: (artifact.metadata?.topics ?? []).slice(0, 8),
      evidenceBindings: {
        customUrls: (artifact.evidenceLinks ?? []).filter(Boolean),
      },
      category: artifact.category || undefined,
      coverImageUrl: extras?.coverImageUrl || undefined,
    }),
  });
  if (!res.ok) {
    return {
      error:
        res.status === 429
          ? "Rate limit hit — wait a minute and try again."
          : "Couldn't create the project. Try again.",
    };
  }
  const data = (await res.json().catch(() => ({}))) as {
    project?: { id?: string };
  };
  const id = data.project?.id ?? null;
  // The log is the product's spine — a created project must appear there,
  // not only in the projects filter. Non-blocking; the project exists
  // either way.
  if (id) {
    void fetch("/api/builder/work-entries", {
      method: "POST",
      signal: AbortSignal.timeout(20000),
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: `Added ${title}`,
        projectId: id,
        sourceUrl: artifact.sourceUrl || undefined,
        visibility: "private",
      }),
    }).catch((err) =>
      logger.error("Log entry for created project failed:", err),
    );
  }
  return { created: { id, title } };
}

interface CoverOwner {
  uid: string;
  storage: FirebaseStorage;
}
export async function intakeCoverOwner(): Promise<
  { owner: CoverOwner; error?: never } | { error: string; owner?: never }
> {
  if (!storage) {
    return { error: "Storage is not available." };
  }
  const { getAuth } = await import("firebase/auth");
  const uid = getAuth().currentUser?.uid;
  return uid ? { owner: { uid, storage } } : { error: "Sign in required." };
}

export async function uploadIntakeCover(
  file: File,
  owner: CoverOwner,
  onProgress: (percent: number) => void,
) {
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const stamp = Date.now();
  const path = `project-images/${owner.uid}/pending-${stamp}/${stamp}.${ext}`;
  const task = uploadBytesResumable(storageRef(owner.storage, path), file, {
    contentType: file.type,
  });
  await new Promise<void>((resolve, reject) => {
    task.on(
      "state_changed",
      (snap) =>
        onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
      reject,
      () => resolve(),
    );
  });
  return getDownloadURL(task.snapshot.ref);
}
