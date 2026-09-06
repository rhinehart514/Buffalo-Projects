import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test.describe(
  "Organization, Space, and Cohort organizer journey",
  {
    tag: "@emulator",
  },
  () => {
    test.setTimeout(150_000);

    test("an organizer operates the network and hands a Cohort to a verified participant", async ({
      browser,
      page,
    }) => {
      await page.goto("/signin?redirect=%2Fmanage", {
        waitUntil: "domcontentloaded",
      });
      await signIn(page, "dev@buffaloprojects.test", "BuffaloDev1");

      await expect(page).toHaveURL(/\/manage$/, { timeout: 15_000 });
      await expect(
        page.getByRole("heading", { name: "Manage what you have access to" }),
      ).toBeVisible({ timeout: 15_000 });

      await expect(
        page.getByRole("link", { name: /Buffalo Test Organization/i }),
      ).toHaveAttribute(
        "href",
        "/manage/organizations/organization%3Abuffalo-test",
      );
      await expect(
        page.getByRole("link", { name: /Buffalo Test Space/i }),
      ).toHaveAttribute("href", "/manage/spaces/space%3Abuffalo-test");
      await expect(
        page.getByRole("link", { name: /Buffalo Test Cohort/i }),
      ).toHaveAttribute("href", "/manage/cohorts/cohort%3Abuffalo-test");

      await page
        .getByRole("link", { name: /Buffalo Test Organization/i })
        .click();
      await expect(
        page.getByRole("heading", { name: "Buffalo Test Organization" }).first(),
      ).toBeVisible();
      await page
        .getByLabel("Authored description")
        .fill(
          "A steward-maintained Organization verified through the browser journey.",
        );
      await page
        .getByLabel("Change note")
        .fill("Verify the organizer stewardship journey");
      await page
        .getByRole("button", { name: "Preview public revision" })
        .click();
      await expect(page.getByText("Preview", { exact: true })).toBeVisible();
      await page
        .getByRole("button", { name: "Publish reviewed revision" })
        .click();
      await expect(
        page.getByText(
          "Public revision saved. The live record now reflects it.",
        ),
      ).toBeVisible();
      await expect(page.getByText(/Revision 2\./)).toBeVisible();

      await page.goto("/manage");
      await page.getByRole("link", { name: /Buffalo Test Space/i }).click();
      await expect(
        page.getByRole("heading", { name: "Buffalo Test Space" }),
      ).toBeVisible();
      await page
        .getByLabel("Availability summary")
        .fill("Weekday evenings by arrangement.");
      await page.getByLabel("Timezone").fill("America/New_York");
      await page.getByRole("button", { name: "Add capability" }).click();
      await page.getByLabel("Capability 1 name").fill("Workshop room");
      await page
        .getByLabel("Capability 1 description")
        .fill("A reservable room for small working groups.");
      await page.getByRole("button", { name: "Save public facts" }).click();
      await page.getByText("Advanced", { exact: true }).click();
      await page.getByLabel("Allowed origins").fill("https://operator.example");
      await page.getByRole("button", { name: "Save embed settings" }).click();
      await expect(page.getByText(/draft · owner · revision 3/i)).toBeVisible();
      await expect(page.getByRole("button", { name: "Publish" })).toBeEnabled();
      await page.getByRole("button", { name: "Publish" }).click();
      await expect(
        page.getByText(/active · owner · revision 4/i),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "View public Space" }),
      ).toHaveAttribute("href", "/spaces/buffalo-test-space");
      await page.getByRole("button", { name: "Open request inbox" }).click();
      await expect(page.getByText("No Space requests.")).toBeVisible();

      await page.goto("/manage");
      await page.getByRole("link", { name: /Buffalo Test Cohort/i }).click();
      await expect(
        page.getByRole("heading", { name: "Buffalo Test Cohort" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Shared context" }).click();
      await page
        .getByLabel("Why this group continues")
        .fill("Turn a trusted working group into repeat collaboration.");
      await page.getByLabel("Rhythm").fill("Every other Thursday");
      await page.getByRole("button", { name: "Save shared context" }).click();
      await expect(page.getByText("Shared context saved.")).toBeVisible();

      await page.getByRole("button", { name: "Schedule meeting" }).click();
      await page.getByLabel("Meeting name").fill("Working session");
      await page.getByLabel("Starts").fill("2026-09-10T18:00");
      await page.getByLabel("Ends").fill("2026-09-10T19:00");
      await page
        .getByLabel("Private meeting link")
        .fill("https://meet.example/private-room");
      await page
        .getByRole("button", { name: "Schedule meeting", exact: true })
        .last()
        .click();
      await expect(
        page.getByText(
          "Meeting scheduled. Its link remains inside this private Cohort.",
        ),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Working session" }),
      ).toBeVisible();

      await page
        .getByRole("textbox", { name: "Email" })
        .fill("participant@buffaloprojects.test");
      await page
        .getByRole("button", { name: "Issue seven-day invitation" })
        .click();
      await expect(
        page.getByText(
          "Invitation issued. Copy the private link before leaving this page.",
        ),
      ).toBeVisible();
      const invitationHref = await page.locator("code").innerText();
      expect(invitationHref).toMatch(
        /\/manage\/cohorts\/cohort%3Abuffalo-test\/invitations\/[^?]+\?token=/,
      );

      const participantContext = await browser.newContext();
      const participantPage = await participantContext.newPage();
      await participantPage.goto(invitationHref);
      await expect(participantPage).toHaveURL(/\/signin\?redirect=/);
      await signIn(
        participantPage,
        "participant@buffaloprojects.test",
        "BuffaloParticipant1",
      );
      await expect(participantPage).toHaveURL(/\/invitations\//);
      await expect(
        participantPage.getByRole("heading", { name: "Join this Cohort" }),
      ).toBeVisible();
      const [acceptanceResponse] = await Promise.all([
        participantPage.waitForResponse(
          (response) =>
            response.url().includes("/invitations/") &&
            response.url().endsWith("/accept"),
        ),
        participantPage
          .getByRole("button", { name: "Accept invitation" })
          .click(),
      ]);
      if (acceptanceResponse.status() !== 200) {
        throw new Error(await acceptanceResponse.text());
      }
      await expect(participantPage).toHaveURL(
        /\/manage\/cohorts\/cohort%3Abuffalo-test$/,
      );
      await expect(
        participantPage.getByRole("heading", { name: "Buffalo Test Cohort" }),
      ).toBeVisible();
      await expect(
        participantPage.getByText(/Private Cohort · Participant/i),
      ).toBeVisible();
      await expect(
        participantPage.getByRole("button", {
          name: "Issue seven-day invitation",
        }),
      ).toHaveCount(0);
      await participantContext.close();
    });
  },
);
