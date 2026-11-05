import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { CREDENTIALS } from "../credentials";
import { SkillTagSchema } from "../schema";
import { JOB_SKILL_VOCABULARY } from "../skills";

import { termCandidates } from "@/services/propose";

function tags(text: string): string[] {
  return termCandidates(text, JOB_SKILL_VOCABULARY).map(
    (candidate) => candidate.tag,
  );
}

describe("IT support skill vocabulary", () => {
  it("tags help desk, desktop, and network support work", () => {
    expect(
      tags(
        "Staff the Helpdesk and provide desktop support. Troubleshoot hardware and printers on macOS. Knowledge of TCP/IP, DHCP and LAN/WAN. CompTIA A+ or Network+ preferred; Security+ a plus.",
      ).sort(),
    ).toEqual(
      [
        "help desk",
        "desktop support",
        "it troubleshooting",
        "macos",
        "tcp/ip",
        "dhcp",
        "lan/wan",
        "comptia a+",
        "comptia network+",
        "comptia security+",
      ].sort(),
    );
  });

  it("leaves the same words alone outside computing", () => {
    expect(
      tags(
        "Troubleshooting production equipment. Networking events monthly. Hardware store experience. A+ attitude.",
      ),
    ).toEqual([]);
  });

  it("gives every credential skill a real, well-formed tag", () => {
    const vocabulary = new Set(JOB_SKILL_VOCABULARY.map(({ tag }) => tag));
    for (const credential of CREDENTIALS) {
      for (const skill of credential.skills) {
        expect(vocabulary, `${credential.slug}: ${skill}`).toContain(skill);
        expect(SkillTagSchema.safeParse(skill).success).toBe(true);
      }
    }
  });
});
