import { verifyBuilderSubject } from "./requestAuth";

import { verifyApiKey } from "@/services/http/apiKeyAuth";

export type BuilderCredentialMode = "session" | "session-or-key" | "actor";
export interface BuilderIdentityPorts {
  readonly session: (request: Request) => Promise<{ uid: string } | null>;
  readonly key: (request: Request) => Promise<{ uid: string } | null>;
}

export async function selectBuilderIdentity(
  request: Request,
  mode: BuilderCredentialMode,
  options: { requireBuilder?: boolean; allowDeleting?: boolean } = {},
  ports: Partial<BuilderIdentityPorts> = {},
): Promise<{ uid: string; actor: "owner" | "agent" } | null> {
  const sessionPort =
    ports.session ??
    ((request: Request) => verifyBuilderSubject(request, options));
  const keyPort = ports.key ?? verifyApiKey;
  const isKey =
    request.headers.get("Authorization")?.startsWith("Bearer bp_") === true;
  if (mode === "actor") {
    const subject = await (isKey ? keyPort(request) : sessionPort(request));
    return subject
      ? { uid: subject.uid, actor: isKey ? "agent" : "owner" }
      : null;
  }
  const session = await sessionPort(request);
  if (session) {
    return { uid: session.uid, actor: "owner" };
  }
  if (mode === "session") {
    return null;
  }
  const key = await keyPort(request);
  return key ? { uid: key.uid, actor: "agent" } : null;
}
