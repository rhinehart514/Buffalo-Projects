"use client";

/**
 * Put a picture up for one of the person's projects. It goes to the same
 * place a Project's images do, under the person's own account, where storage
 * rules let only them write and only an image of a sane size through.
 */
export async function uploadProjectPicture(
  projectId: string,
  file: File,
): Promise<string> {
  const [{ storage }, { getAuth }, { getDownloadURL, ref, uploadBytes }] =
    await Promise.all([
      import("@/services/firebase"),
      import("firebase/auth"),
      import("firebase/storage"),
    ]);
  const uid = getAuth().currentUser?.uid;
  if (!storage || !uid) {
    throw new Error("Sign in again to add a picture.");
  }
  const kind = file.type.split("/")[1] ?? "jpg";
  const folder = projectId.replace(/[^a-z0-9.-]+/gi, "-");
  const uploaded = await uploadBytes(
    ref(storage, `project-images/${uid}/${folder}/${Date.now()}.${kind}`),
    file,
    { contentType: file.type },
  );
  return getDownloadURL(uploaded.ref);
}
