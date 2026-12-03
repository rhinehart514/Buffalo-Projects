import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";
import { z } from "zod";

import {
  createOpportunityTestUser,
  opportunityEmulatorDb,
  removeOpportunityTestUser,
  type OpportunityTestUser,
} from "./fixtures/opportunity-actions/emulator";

const tradeId = "buffalo-trades-validation";
const grantId = "wilson-design-access-2027";
// The funder's deadline, as src/opportunityActions/catalog.ts records it. The
// catalog imports JSON, which Playwright's loader cannot read.
const grantDeadline = "2026-11-30T21:00:00.000Z";
const startSchema = z.object({
  journey: z.object({
    id: z.string(),
    projectId: z.string(),
    events: z.array(z.unknown()),
  }),
  project: z.object({ id: z.string(), privacy: z.string() }),
  artifact: z.object({ content: z.string(), filename: z.string() }),
});

// Reads use the deployed source contract; writes below are restricted to named
// demo emulator fixtures and cannot silently fall back to production Firebase.
test.describe("Opportunity to action — public working outputs", () => {
  test.setTimeout(120_000);
  for (const width of [1440, 390]) {
    test(`evidence and the first action are usable at ${width}px`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/start/${tradeId}`, {
        waitUntil: "domcontentloaded",
      });
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        /trade/i,
      );
      await expect(
        page.getByRole("link", { name: /starter|explorer/i }).first(),
      ).toBeVisible();
      await expect(
        page
          .getByText(
            /demand.*(not|unverified)|does not establish.*demand|hypothes/i,
          )
          .first(),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(page.locator("article").first()).toHaveCSS("opacity", "1");
      await page.screenshot({
        path: testInfo.outputPath(`opportunity-${width}.png`),
        fullPage: true,
        animations: "disabled",
      });
    });
  }
  test("the anonymous explorer download works offline and exports its filtered data", async ({
    page,
    request,
  }) => {
    const response = await request.get(
      `/api/action-starters/${tradeId}/starter`,
    );
    expect(response.status(), await response.text()).toBe(200);
    expect(response.headers()["content-disposition"]).toMatch(
      /attachment.*\.html/,
    );
    const html = await response.text();
    expect(html).toContain("<html");
    await page.setContent(html);
    await expect(page.getByRole("table")).toBeVisible();
    const rowsBefore = await page.locator("tbody tr").count();
    expect(rowsBefore).toBeGreaterThan(0);
    const firstValue = await page.locator("tbody tr td").first().innerText();
    await page.getByRole("searchbox").fill(firstValue);
    expect(await page.locator("tbody tr").count()).toBeLessThanOrEqual(
      rowsBefore,
    );
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: /csv/i }).click();
    const download = await downloadEvent;
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
    const path = await download.path();
    expect(path).toBeTruthy();
    expect(await readFile(path!, "utf8")).toContain(firstValue);
  });
  test("the grant starter is an editable preparation packet, not an automatic application", async ({
    page,
    request,
  }) => {
    const response = await request.get(
      `/api/action-starters/${grantId}/starter`,
    );
    // The starter verifies the live source first. After the funder's deadline
    // the source no longer says the process is open, so it refuses and creates
    // nothing. (The gate's clock is pinned to the bundled snapshot, so the
    // live source, not the clock, decides.)
    if (response.status() === 409 || Date.now() >= Date.parse(grantDeadline)) {
      expect(response.status()).toBe(409);
      expect(await response.text()).toContain("no project was created");
      return;
    }
    expect(response.status(), await response.text()).toBe(200);
    await page.setContent(await response.text());
    await expect(
      page.getByText(/not.*submi|preparation only|does not submit/i).first(),
    ).toBeVisible();
    const answer = "A real draft for a safely scoped outdoor access project.";
    await page.getByRole("textbox").first().fill(answer);
    const downloadEvent = page.waitForEvent("download");
    await page
      .getByRole("button", {
        name: /download my working notes/i,
      })
      .click();
    const download = await downloadEvent;
    expect(await readFile((await download.path())!, "utf8")).toContain(answer);
  });
});

test.describe(
  "Opportunity to action — owner-authorized work",
  { tag: "@emulator" },
  () => {
    test.setTimeout(180_000);
    test("a builder can keep the starter and record meaningful work through the real interface", async ({
      page,
      request,
    }, testInfo) => {
      const owner = await createOpportunityTestUser(request, "interface");
      try {
        await page.goto(
          `/signin?redirect=${encodeURIComponent(`/start/${tradeId}`)}`,
          { waitUntil: "domcontentloaded" },
        );
        await page.getByLabel("Email", { exact: true }).fill(owner.email);
        await page.getByLabel("Password", { exact: true }).fill(owner.password);
        await page.getByRole("button", { name: /sign in/i }).click();
        await expect(page).toHaveURL(new RegExp(`/start/${tradeId}$`), {
          timeout: 30000,
        });
        await page.goto(`/start/${tradeId}`, {
          waitUntil: "domcontentloaded",
        });
        await page
          .getByLabel("Project title", { exact: true })
          .fill("My first useful trade explorer");
        await page
          .getByRole("checkbox", { name: /save this starting point/i })
          .check();
        await page
          .getByRole("button", {
            name: "Start my private project",
            exact: true,
          })
          .click();
        await expect(
          page.getByRole("heading", {
            name: "Your private starting point is ready.",
          }),
        ).toBeVisible({ timeout: 60000 });
        await page
          .getByRole("link", { name: "Continue your project", exact: true })
          .click();
        await expect(page).toHaveURL(/\/app\/actions/);
        const note =
          "I opened the working explorer, compared license categories, and wrote a specific question to validate with a future user.";
        await page
          .getByLabel("What did you do, and what did you learn?")
          .fill(note);
        await page
          .getByRole("button", { name: "Save this work", exact: true })
          .click();
        await expect(
          page.getByRole("status").filter({ hasText: "Your work is saved." }),
        ).toBeVisible();
        await expect(page.getByLabel("Saved work")).toContainText(note);
        const downloaded = page.waitForEvent("download");
        await page
          .getByRole("button", { name: "Download your starter", exact: true })
          .click();
        expect((await downloaded).suggestedFilename()).toMatch(
          /starter\.html$/,
        );
        await page.setViewportSize({ width: 390, height: 900 });
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: testInfo.outputPath("private-opportunity-work.png"),
          fullPage: true,
          animations: "disabled",
        });
      } finally {
        await removeOpportunityTestUser(request, owner);
      }
    });

    test("source → private Project → meaningful work → self-reported outcome preserves authority and retries", async ({
      request,
    }) => {
      const fixtures: OpportunityTestUser[] = [];
      try {
        const owner = await createOpportunityTestUser(request, "owner");
        fixtures.push(owner);
        const outsider = await createOpportunityTestUser(request, "outsider");
        fixtures.push(outsider);
        const headers = { Authorization: `Bearer ${owner.token}` };
        const outsiderHeaders = { Authorization: `Bearer ${outsider.token}` };
        const anonymous = await request.post("/api/opportunity-actions/start", {
          data: { opportunityId: tradeId, consent: true },
        });
        expect(anonymous.status()).toBe(401);
        const noConsent = await request.post("/api/opportunity-actions/start", {
          headers,
          data: { opportunityId: tradeId },
        });
        expect(noConsent.status()).toBe(400);
        const input = {
          opportunityId: tradeId,
          projectTitle: "Opportunity acceptance proof",
          consent: true,
        };
        const started = await request.post("/api/opportunity-actions/start", {
          headers,
          data: input,
        });
        expect(started.ok(), await started.text()).toBe(true);
        const first = startSchema.parse(await started.json());
        expect(first.project.privacy).toBe("private");
        expect(first.journey.events).toHaveLength(0);
        const retried = await request.post("/api/opportunity-actions/start", {
          headers,
          data: input,
        });
        expect(retried.ok(), await retried.text()).toBe(true);
        const retry = startSchema.parse(await retried.json());
        expect(retry.journey.id).toBe(first.journey.id);
        expect(retry.project.id).toBe(first.project.id);
        const db = opportunityEmulatorDb();
        const projects = await db
          .collection("builders")
          .doc(owner.uid)
          .collection("projects")
          .get();
        expect(projects.size).toBe(1);
        const work = await db
          .collection("builders")
          .doc(owner.uid)
          .collection("workEntries")
          .get();
        expect(work.size).toBe(1);
        expect(work.docs[0]!.data()).toMatchObject({
          source: "agent",
          agentDrafted: true,
          visibility: "private",
          projectId: first.project.id,
        });
        const privateStarter = await request.get(
          `/api/opportunity-actions/${first.journey.id}/starter`,
          { headers },
        );
        expect(privateStarter.ok()).toBe(true);
        expect(await privateStarter.text()).toContain(
          first.artifact.content.slice(0, 100),
        );
        const strangerStarter = await request.get(
          `/api/opportunity-actions/${first.journey.id}/starter`,
          { headers: outsiderHeaders },
        );
        expect([403, 404]).toContain(strangerStarter.status());
        const strangerProgress = await request.post(
          `/api/opportunity-actions/${first.journey.id}/progress`,
          {
            headers: outsiderHeaders,
            data: {
              kind: "progress",
              stepId: "question",
              note: "I should not be able to edit another person's work.",
            },
          },
        );
        expect([403, 404]).toContain(strangerProgress.status());
        const progress = {
          kind: "progress",
          stepId: "question",
          note: "I opened the working explorer and recorded a falsifiable service-delay question.",
        };
        const progressed = await request.post(
          `/api/opportunity-actions/${first.journey.id}/progress`,
          { headers, data: progress },
        );
        expect(progressed.ok(), await progressed.text()).toBe(true);
        const progressRetry = await request.post(
          `/api/opportunity-actions/${first.journey.id}/progress`,
          { headers, data: progress },
        );
        expect(progressRetry.ok()).toBe(true);
        const outcome = await request.post(
          `/api/opportunity-actions/${first.journey.id}/progress`,
          {
            headers,
            data: {
              kind: "outcome",
              outcome: "Feedback received",
              note: "A person tried the draft and gave feedback; this is my report, not independently verified.",
            },
          },
        );
        expect(outcome.ok(), await outcome.text()).toBe(true);
        const journeys = await request.get("/api/opportunity-actions", {
          headers,
        });
        const payload = z
          .object({
            journeys: z.array(
              z.object({
                id: z.string(),
                events: z.array(
                  z.object({ kind: z.string(), verification: z.string() }),
                ),
              }),
            ),
          })
          .parse(await journeys.json());
        const journey = payload.journeys.find(
          (item) => item.id === first.journey.id,
        )!;
        expect(
          journey.events.filter((event) => event.kind === "progress"),
        ).toHaveLength(1);
        expect(
          journey.events.find((event) => event.kind === "outcome")
            ?.verification,
        ).toBe("self-reported");
        const agentKey = `bp_opportunity_fixture_${owner.uid}`;
        await db
          .collection("builders")
          .doc(owner.uid)
          .set(
            {
              apiKeyHash: createHash("sha256").update(agentKey).digest("hex"),
              apiKeyExpiresAt: new Date(Date.now() + 3600000).toISOString(),
            },
            { merge: true },
          );
        const agentHeaders = { Authorization: `Bearer ${agentKey}` };
        const brief = await request.get(
          `/api/opportunity-actions/${first.journey.id}/brief`,
          { headers: agentHeaders },
        );
        expect(brief.ok(), await brief.text()).toBe(true);
        expect(JSON.stringify(await brief.json())).toContain(first.project.id);
        const agentNote =
          "I reviewed the public evidence and prepared a private research draft for the owner to review.";
        const agentProgress = await request.post(
          `/api/opportunity-actions/${first.journey.id}/progress`,
          {
            headers: agentHeaders,
            data: { kind: "progress", stepId: "question", note: agentNote },
          },
        );
        expect(agentProgress.ok(), await agentProgress.text()).toBe(true);
        const agentResult = z
          .object({
            journey: z.object({
              events: z.array(
                z.object({ note: z.string(), actor: z.string().optional() }),
              ),
            }),
          })
          .parse(await agentProgress.json());
        expect(
          agentResult.journey.events.find((event) => event.note === agentNote)
            ?.actor,
        ).toBe("agent");
        const strangerBrief = await request.get(
          `/api/opportunity-actions/${first.journey.id}/brief`,
          { headers: outsiderHeaders },
        );
        expect([403, 404]).toContain(strangerBrief.status());
        const strangerList = await request.get("/api/opportunity-actions", {
          headers: outsiderHeaders,
        });
        expect((await strangerList.json()).journeys).toEqual([]);
        expect(
          (
            await request.get("/api/opportunity-actions/scoreboard", {
              headers,
            })
          ).status(),
        ).toBe(403);
        const stored = await db
          .collection("builders")
          .doc(owner.uid)
          .collection("opportunityActions")
          .get();
        expect(stored.docs[0]!.data()["metricsEligible"]).toBe(false);
      } finally {
        for (const fixture of fixtures.reverse())
          await removeOpportunityTestUser(request, fixture);
      }
    });
  },
);
