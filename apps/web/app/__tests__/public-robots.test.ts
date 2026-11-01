import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { matchRobotsRule, parseRobotsTxt } from "@/jobs/collectors/robots";

const text = readFileSync(resolve(process.cwd(), "public/robots.txt"), "utf8");
const groups = parseRobotsTxt(text);
const agents = [...text.matchAll(/^User-agent: (.+)$/gm)].map((match) =>
  match[1] === "*" ? "UnlistedSearchBot" : match[1]!,
);

describe("public crawler rules", () => {
  it.each(agents)("keeps %s out of outbound tracking redirects", (agent) => {
    for (const path of ["/go/job/example", "/go/event/example?from=search"]) {
      expect(matchRobotsRule(groups, agent, path).rule?.directive).toBe(
        "disallow",
      );
    }
    for (const path of [
      "/",
      "/jobs",
      "/events",
      "/sitemap.xml",
      "/indexnow-key.txt",
    ]) {
      expect(matchRobotsRule(groups, agent, path).rule?.directive).not.toBe(
        "disallow",
      );
    }
  });
});
