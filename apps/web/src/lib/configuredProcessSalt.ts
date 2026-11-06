import { randomBytes } from "node:crypto";

export function createConfiguredProcessSalt(envName: string) {
  let processSalt: string | undefined;
  return (env: typeof process.env = process.env): string => {
    const configured = env[envName]?.trim();
    if (configured) {
      return configured;
    }
    processSalt ??= randomBytes(32).toString("base64url");
    return processSalt;
  };
}
