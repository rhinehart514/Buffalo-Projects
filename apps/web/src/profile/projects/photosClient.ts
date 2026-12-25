"use client";

import { useCallback, useEffect, useState } from "react";

import type { People } from "@/projectRecord/contracts";
import type { ProjectPhoto } from "@/projectRecord/photo";
import {
  authorizedRequest,
  clientRequest,
} from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";
import { useOwnerRead, writeOwner } from "@/stores/ownerReads";

/*
 * A project's dated photos in the browser. The pictures come through the
 * project's own route, signed in like every other read, so none of them has
 * an address that opens without it.
 */

interface PhotosRead {
  readonly photos: readonly ProjectPhoto[];
  readonly people: People;
}

const url = (projectId: string, photoId?: string) =>
  `/api/projects/${encodeURIComponent(projectId)}/photos${photoId ? `/${encodeURIComponent(photoId)}` : ""}`;

/** What is on one project, and the two moves that change it. Both throw what went wrong. */
export function usePhotos(projectId: string) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const key = `photos:${projectId}`;
  const { value, error, again } = useOwnerRead(uid, key, () =>
    clientRequest<PhotosRead>(url(projectId), { cache: "no-store" }),
  );

  const add = async (given: { file: File; day: string; words: string }) => {
    const body = new FormData();
    body.set("day", given.day);
    body.set("words", given.words);
    body.set("file", given.file);
    await clientRequest<{ photo: ProjectPhoto }>(
      url(projectId),
      { method: "POST", body },
      "That didn’t save. Try again.",
    );
    await again();
  };

  const remove = async (photo: ProjectPhoto) => {
    await clientRequest<{ ok: true }>(
      url(projectId, photo.id),
      { method: "DELETE" },
      "That didn’t delete. Try again.",
    );
    if (uid && value) {
      writeOwner<PhotosRead>(uid, key, {
        ...value,
        photos: value.photos.filter((each) => each.id !== photo.id),
      });
    }
    await again();
  };

  return {
    uid,
    photos: value?.photos ?? null,
    people: value?.people ?? {},
    failed: Boolean(error) && !value,
    again,
    add,
    remove,
  };
}

/** One picture, as an address only this page can open; let go when it leaves. */
export function usePicture(projectId: string, photoId: string) {
  const [held, setHeld] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    const leaving = new AbortController();
    let made: string | null = null;
    setHeld(null);
    setFailed(false);
    authorizedRequest(url(projectId, photoId), {
      cache: "no-store",
      signal: leaving.signal,
    })
      .then((response) => response.blob())
      .then(
        (blob) => {
          if (!leaving.signal.aborted) {
            made = URL.createObjectURL(blob);
            setHeld(made);
          }
        },
        () => {
          if (!leaving.signal.aborted) {
            setFailed(true);
          }
        },
      );
    return () => {
      leaving.abort();
      if (made) {
        URL.revokeObjectURL(made);
      }
    };
  }, [projectId, photoId, tries]);
  const again = useCallback(() => setTries((n) => n + 1), []);
  return { src: held, failed, again };
}
