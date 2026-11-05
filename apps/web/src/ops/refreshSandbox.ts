/**
 * Starts the daily refresh in a Vercel Sandbox and returns while it runs.
 *
 * The sandbox boots from a shallow clone of main and runs the same
 * scripts/refresh-data.sh the Mac runs. The job holds the Firestore lease,
 * writes its own run record and alert, then calls /api/cron/refresh/complete
 * so production stops the VM. If that callback never comes, the session
 * timeout stops it.
 */
import { REPO_URL, DEPLOY_BRANCH } from "./repository";
export const SANDBOX_WORKDIR = "/vercel/sandbox";

/** Hobby allows 4 vCPUs and 45-minute sessions; Pro allows 8 and 24 hours. */
const DEFAULT_VCPUS = 4;
const DEFAULT_TIMEOUT_MINUTES = 45;

/** The refresh cannot run without these. */
export const REQUIRED_ENV = [
  "REFRESH_GITHUB_TOKEN",
  "FIREBASE_SERVICE_ACCOUNT_BASE64",
  "TYPESAFE_API_KEY",
] as const;

/** Passed through when set; each one only adds a step (mail, indexing). */
export const OPTIONAL_ENV = [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
  "UNSUBSCRIBE_SECRET",
  "RESEND_API_KEY",
  "RESEND_FROM",
  "ADMIN_EMAILS",
  "CRON_SECRET",
  "GOOGLE_INDEXING_SERVICE_ACCOUNT_BASE64",
  "INDEXNOW_KEY",
  // Publish through the snapshot store instead of a commit to main.
  "SNAPSHOT_SOURCE",
  "SNAPSHOT_BUCKET",
  "SNAPSHOT_PREFIX",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "VERCEL_DEPLOY_HOOK_URL",
] as const;

export interface SandboxPlan {
  missing: string[];
  name: string;
  vcpus: number;
  timeoutMs: number;
  env: Record<string, string>;
  source: {
    type: "git";
    url: string;
    username: string;
    password: string;
    depth: number;
    revision: string;
  };
  command: { cmd: string; args: string[]; cwd: string };
}

function intInRange(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed)
    ? Math.min(max, Math.max(min, parsed))
    : fallback;
}

export function sandboxPlan(input: {
  env: Record<string, string | undefined>;
  runId: string;
  callbackUrl: string;
  callbackToken: string;
}): SandboxPlan {
  const { env } = input;
  const missing = REQUIRED_ENV.filter((key) => !env[key]);
  const vcpus = intInRange(env["REFRESH_SANDBOX_VCPUS"], DEFAULT_VCPUS, 1, 8);
  const timeoutMinutes = intInRange(
    env["REFRESH_SANDBOX_TIMEOUT_MINUTES"],
    DEFAULT_TIMEOUT_MINUTES,
    10,
    180,
  );
  const token = env["REFRESH_GITHUB_TOKEN"] ?? "";
  const passed: Record<string, string> = {};
  for (const key of [...REQUIRED_ENV, ...OPTIONAL_ENV]) {
    const value = env[key];
    if (value) {
      passed[key] = value;
    }
  }
  return {
    missing,
    name: input.runId,
    vcpus: vcpus > 1 && vcpus % 2 === 1 ? vcpus - 1 : vcpus,
    timeoutMs: timeoutMinutes * 60 * 1000,
    env: {
      ...passed,
      // The gh CLI, when present, files the data-triage issue with it.
      GH_TOKEN: token,
      REFRESH_RUNNER: "sandbox",
      REFRESH_RUN_ID: input.runId,
      REFRESH_CALLBACK_URL: input.callbackUrl,
      REFRESH_CALLBACK_TOKEN: input.callbackToken,
      REFRESH_SANDBOX_TIMEOUT_MINUTES: String(timeoutMinutes),
      NEXT_PUBLIC_SITE_URL: "https://buffaloprojects.com",
      CI: "1",
    },
    source: {
      type: "git",
      url: REPO_URL,
      username: "x-access-token",
      password: token,
      depth: 50,
      revision: DEPLOY_BRANCH,
    },
    command: {
      cmd: "bash",
      args: ["scripts/refresh-data.sh", "--runner=sandbox"],
      cwd: SANDBOX_WORKDIR,
    },
  };
}

export interface LaunchedSandbox {
  sandboxName: string;
  commandId: string;
}

export async function launchRefreshSandbox(
  plan: SandboxPlan,
): Promise<LaunchedSandbox> {
  const { Sandbox } = await import("@vercel/sandbox");
  const sandbox = await Sandbox.create({
    name: plan.name,
    source: plan.source,
    resources: { vcpus: plan.vcpus },
    timeout: plan.timeoutMs,
    env: plan.env,
    persistent: false,
    tags: { job: "data-refresh" },
  });
  try {
    const command = await sandbox.runCommand({
      ...plan.command,
      detached: true,
    });
    return { sandboxName: sandbox.name, commandId: command.cmdId };
  } catch (error) {
    await sandbox
      .stop()
      .catch((cleanupError) =>
        console.error("Refresh sandbox cleanup failed", cleanupError),
      );
    throw error;
  }
}

export async function stopRefreshSandbox(
  name: string,
): Promise<{ activeCpuMs: number | null }> {
  const { Sandbox } = await import("@vercel/sandbox");
  const sandbox = await Sandbox.get({ name });
  await sandbox.stop();
  return { activeCpuMs: sandbox.activeCpuUsageMs ?? null };
}
