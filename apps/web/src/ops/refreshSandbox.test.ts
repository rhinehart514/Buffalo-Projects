// @vitest-environment node
import { describe, expect, it } from "vitest";

import { sandboxPlan } from "./refreshSandbox";

const base = {
  runId: "refresh-20261019-1117-abc123",
  callbackUrl: "https://buffaloprojects.com/api/cron/refresh/complete",
  callbackToken: "one-time",
};
const complete = {
  REFRESH_GITHUB_TOKEN: "github_pat_x",
  FIREBASE_SERVICE_ACCOUNT_BASE64: "e30=",
  TYPESAFE_API_KEY: "ts",
};

describe("sandboxPlan", () => {
  it("lists missing required secrets", () => {
    expect(sandboxPlan({ ...base, env: {} }).missing).toEqual([
      "REFRESH_GITHUB_TOKEN",
      "FIREBASE_SERVICE_ACCOUNT_BASE64",
      "TYPESAFE_API_KEY",
    ]);
    expect(sandboxPlan({ ...base, env: complete }).missing).toEqual([]);
  });

  it("runs the shared entry on main with secrets only in env", () => {
    const plan = sandboxPlan({
      ...base,
      env: { ...complete, SMTP_USER: "bot", CRON_SECRET: "never-passed" },
    });
    expect(plan.command).toEqual({
      cmd: "bash",
      args: ["scripts/refresh-data.sh", "--runner=sandbox"],
      cwd: "/vercel/sandbox",
    });
    expect(plan.source).toMatchObject({
      revision: "main",
      depth: 50,
      password: "github_pat_x",
    });
    expect(plan.env).toMatchObject({
      REFRESH_RUNNER: "sandbox",
      REFRESH_RUN_ID: base.runId,
      REFRESH_CALLBACK_TOKEN: "one-time",
      SMTP_USER: "bot",
      TYPESAFE_API_KEY: "ts",
    });
    expect(plan.env).toHaveProperty("CRON_SECRET", "never-passed");
    expect(JSON.stringify(plan.command)).not.toContain("github_pat_x");
  });

  it("defaults to 4 vCPUs for 45 minutes and clamps overrides", () => {
    const plan = sandboxPlan({ ...base, env: complete });
    expect(plan.vcpus).toBe(4);
    expect(plan.timeoutMs).toBe(45 * 60_000);
    const odd = sandboxPlan({
      ...base,
      env: {
        ...complete,
        REFRESH_SANDBOX_VCPUS: "3",
        REFRESH_SANDBOX_TIMEOUT_MINUTES: "900",
      },
    });
    expect(odd.vcpus).toBe(2);
    expect(odd.timeoutMs).toBe(180 * 60_000);
  });
});
