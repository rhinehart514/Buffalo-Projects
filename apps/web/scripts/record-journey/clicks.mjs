// Clicks every control on Projects and one project, against a local
// emulator-backed server with the record open to the seeded dev builder:
//
//   pnpm --filter @buffalo/web dev:emulator   (with PROJECT_RECORD_BUILDER_IDS
//                                              set to the dev builder's uid)
//   pnpm --filter @buffalo/web record:journey
//
// RECORD_JOURNEY_URL picks the server; W picks the width (1440, 390).
import { chromium } from "@playwright/test";

const BASE = process.env["RECORD_JOURNEY_URL"] ?? "http://localhost:3000";
const OUT = `${process.env["TMPDIR"] ?? "/tmp"}/record-journey-`;
const width = Number(process.env.W ?? 1440);
const only = process.env.ONLY ?? "";
const results = [];
const problems = [];

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(30_000);
page.setDefaultNavigationTimeout(60_000);
page.on("console", (m) => {
  if (
    m.type() === "error" &&
    !/securetoken|negative time stamp|Download the React/u.test(m.text())
  ) {
    problems.push(`console: ${m.text().slice(0, 200)}`);
  }
});
page.on("pageerror", (e) =>
  problems.push(`pageerror: ${e.message.slice(0, 200)}`),
);
page.on("response", (r) => {
  if (r.url().includes("/api/") && r.status() >= 400) {
    problems.push(
      `${r.request().method()} ${new URL(r.url()).pathname} ${r.status()}`,
    );
  }
});

async function step(name, fn) {
  if (only && !name.startsWith(only)) return;
  const before = problems.length;
  try {
    await fn();
    const fresh = problems.slice(before);
    results.push({ name, ok: fresh.length === 0, note: fresh.join(" | ") });
  } catch (error) {
    const file = `${OUT}${name.replace(/[^a-z0-9]+/giu, "-")}.png`;
    await page.screenshot({ path: file }).catch(() => undefined);
    results.push({
      name,
      ok: false,
      note: `${String(error.message).split("\n")[0].slice(0, 220)}`,
    });
  }
}

const board = async () => {
  await page.goto(`${BASE}/app/portfolio`);
  await page.getByRole("table", { name: "Projects" }).waitFor();
  await page
    .locator("tbody th[scope=row] a")
    .first()
    .waitFor({ timeout: 40_000 });
};

// Sign in.
await page.goto(`${BASE}/signin?redirect=%2Fapp%2Fportfolio`);
await page.getByText("Use a password").click();
await page.locator("input[type=email]").fill("dev@buffaloprojects.test");
await page.locator("input[type=password]").fill("BuffaloDev1");
await page
  .locator("form:has(input[type=password]) button[type=submit]")
  .click();
await page.waitForURL(/app\/portfolio/u, { timeout: 60_000 });

await step("board: loads with rows", board);

await step("board: each condition key filters, and again clears", async () => {
  const keys = page
    .getByRole("group", { name: "Show projects by condition" })
    .getByRole("button");
  const n = await keys.count();
  for (let i = 0; i < n; i += 1) {
    const key = keys.nth(i);
    const count = Number((await key.innerText()).match(/\d+/u)?.[0] ?? 0);
    await key.click();
    await page.waitForTimeout(150);
    const rows = await page.locator("tbody th[scope=row]").count();
    if (rows !== count)
      throw new Error(`key ${i} says ${count}, shows ${rows}`);
    await key.click();
  }
});

await step("board: sort by every column, both ways, then off", async () => {
  const heads = page.locator("thead th button");
  const n = await heads.count();
  for (let i = 0; i < n; i += 1) {
    for (let k = 0; k < 3; k += 1) {
      await heads.nth(i).click();
    }
  }
  const sorted = await page.locator("thead th[aria-sort]").count();
  if (sorted !== 0) throw new Error("a sort stuck after three clicks");
});

await step("board: open a row in place and follow its link", async () => {
  await page
    .locator("tbody th[scope=row] button[aria-expanded]")
    .first()
    .click();
  await page
    .getByRole("link", { name: /^Open / })
    .first()
    .waitFor();
  await page
    .locator("tbody th[scope=row] button[aria-expanded=true]")
    .first()
    .click();
});

await step("board: group view folds and unfolds", async () => {
  await page.getByRole("button", { name: "By group" }).click();
  const header = page.locator("th[scope=rowgroup] button").first();
  const before = await page.locator("tbody th[scope=row]").count();
  await header.click();
  const folded = await page.locator("tbody th[scope=row]").count();
  if (folded >= before) throw new Error("folding hid nothing");
  await header.click();
  await page.getByRole("button", { name: "All projects" }).click();
});

await step("board: search finds and opens a project", async () => {
  await page
    .getByRole("searchbox", { name: "Search every project" })
    .fill("password reset");
  await page.getByText(/Found in \d+ project/u).waitFor({ timeout: 20_000 });
  await page.locator("main a[href^='/app/p/']").first().click();
  await page.waitForURL(/app\/p\//u);
  await board();
});

await step("board: people sheet opens and closes", async () => {
  await page.getByRole("button", { name: "People", exact: true }).click();
  await page.getByText("Your keys").waitFor();
  await page.keyboard.press("Escape");
  await page.getByText("Your keys").waitFor({ state: "hidden" });
});

await step("board: add an agent, copy its key, switch it off", async () => {
  await page.getByRole("button", { name: "People", exact: true }).click();
  await page.getByRole("button", { name: "Add an agent" }).click();
  await page.getByPlaceholder(/koda/u).fill("e2e-agent");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByText(/bpk_/u).waitFor();
  await page.getByRole("button", { name: "Done" }).click();
  const row = page.locator("li", { hasText: "e2e-agent" }).last();
  await row.getByRole("button", { name: "Off" }).click();
  await page.getByRole("button", { name: /Switch e2e-agent off/u }).click();
  await page
    .locator("li", { hasText: "e2e-agent" })
    .first()
    .waitFor({ state: "detached", timeout: 10_000 })
    .catch(() => {
      throw new Error("revoked key still listed");
    });
  await page.keyboard.press("Escape");
});

await step("board: run a skill once on every project", async () => {
  await page.getByRole("button", { name: "Run a skill" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByText(/sent out/u).waitFor();
});

await step("board: expand a run and stop a schedule", async () => {
  await page
    .locator("section[aria-labelledby=runs-title] li button[aria-expanded]")
    .first()
    .click();
  await page
    .locator("section[aria-labelledby=runs-title] a[href^='/app/p/']")
    .first()
    .waitFor();
  const stop = page.getByRole("button", { name: "Stop" }).first();
  if (await stop.count()) {
    await stop.click();
    await page.getByText("Stopped").waitFor();
  }
});

await step("board: create a project and land on it", async () => {
  await board();
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Name").fill("E2E Kiln");
  await page.getByLabel("What it is").fill("A test project from the journey");
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/app\/p\//u, { timeout: 30_000 });
  await page.getByRole("heading", { name: "E2E Kiln" }).waitFor();
});

const projectUrl = page.url();

await step("project: write an update with the quiet composer", async () => {
  const box = page.getByRole("textbox", { name: "Write on this project" });
  await box.click();
  await page
    .getByRole("radiogroup", { name: "What you are writing" })
    .waitFor();
  await box.fill("Kiln firing schedule set\nThree firings a week from Monday.");
  await page.getByRole("button", { name: "Record" }).click();
  await page.getByText("Update recorded").waitFor();
  await page.getByText("Kiln firing schedule set").first().waitFor();
});

await step(
  "project: record a decision with ⌘↵ and see it under Decided",
  async () => {
    const box = page.getByRole("textbox", { name: "Write on this project" });
    await box.click();
    await page.getByRole("radio", { name: "Decision" }).click();
    await box.fill("Price firings at $40");
    await box.press("Meta+Enter");
    await page.getByText("Decision recorded").waitFor();
    await page.getByRole("heading", { name: /Decided/u }).waitFor();
  },
);

await step(
  "project: c focuses the composer, a trailing ? makes it a question",
  async () => {
    await page.locator("h1").click();
    await page.keyboard.press("c");
    const focused = await page.evaluate(() =>
      document.activeElement?.hasAttribute("data-composer"),
    );
    if (!focused) throw new Error("c did not focus the composer");
    await page.keyboard.type("Ship on Tuesday?");
    await page
      .getByRole("radio", { name: "Question", checked: true })
      .waitFor();
    await page.getByRole("textbox", { name: "Write on this project" }).fill("");
  },
);

await step("project: ask a question, answer it in place", async () => {
  const box = page.getByRole("textbox", { name: "Write on this project" });
  await box.click();
  await page.getByRole("radio", { name: "Question" }).click();
  await box.fill("Open on Sundays?");
  await page.getByRole("button", { name: "Record" }).click();
  await page.getByText("Question recorded").waitFor();
  await page.getByRole("button", { name: "Open on Sundays?" }).click();
  await page
    .getByRole("textbox", { name: /Answer: Open on Sundays/u })
    .fill("No, weekdays only.");
  await page.getByRole("button", { name: "Answer", exact: true }).click();
  await page.getByText("Answered").waitFor();
  // The decision keeps the question it answered.
  await page.getByText("Answers: Open on Sundays?").first().waitFor();
});

await step(
  "project: add a task, take it, hand it on, take it back, finish it",
  async () => {
    const box = page.getByRole("textbox", { name: "Write on this project" });
    await box.click();
    await page.getByRole("radio", { name: "Task" }).click();
    await box.fill("Order kiln shelves");
    await page.getByRole("button", { name: "Record" }).click();
    await page.getByText("Task recorded").waitFor();
    await page.getByRole("button", { name: /Order kiln shelves/u }).click();
    await page.getByRole("button", { name: "Take" }).click();
    await page.getByText("Yours for two hours").waitFor();
    const give = page.getByRole("combobox", { name: "Give to" }).first();
    await give.waitFor();
    const options = await give.locator("option").allInnerTexts();
    const agent = options.find((o) => /’s /u.test(o));
    if (!agent) throw new Error(`no agent to hand to: ${options.join(", ")}`);
    await give.selectOption({ label: agent });
    await page.getByText(new RegExp(`Handed to ${agent}`, "u")).waitFor();
    await page
      .getByRole("combobox", { name: "Give to" })
      .first()
      .selectOption({ label: "Take back" });
    await page.getByText("Taken back").waitFor();
    await page
      .getByRole("button", { name: "Done", exact: true })
      .first()
      .click();
    await page
      .getByText(/^Done$/u)
      .first()
      .waitFor();
  },
);

await step("project: history filters and bursts", async () => {
  for (const name of ["People", "Agents", "All"]) {
    await page.getByRole("radio", { name }).last().click();
  }
});

await step("project: link a site and unlink it", async () => {
  await page
    .getByRole("button", { name: "Link a repo, site or device" })
    .click();
  await page.getByRole("combobox", { name: "Kind" }).selectOption("site");
  const site = `e2e-${Date.now()}.example`;
  await page.getByRole("textbox", { name: "Address" }).fill(site);
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await page
    .getByRole("button", { name: new RegExp(`Unlink .*${site}`, "u") })
    .click();
  await page.getByText("Unlinked").waitFor();
});

await step(
  "project: write the brief, edit a line in place, and remove it",
  async () => {
    // Unwritten sections wait in one line; choosing one opens its field.
    await page
      .getByRole("button", { name: "The problem", exact: true })
      .click();
    const add = page.getByRole("textbox", { name: "Add to The problem" });
    await add.fill("Kilns crack");
    await add.press("Enter");
    await page.getByRole("button", { name: "Edit: Kilns crack" }).click();
    const edit = page.getByRole("textbox", { name: "Edit: The problem" });
    await edit.fill("Kilns crack when they cool too fast");
    await edit.press("Enter");
    const line = page.getByRole("button", {
      name: "Edit: Kilns crack when they cool too fast",
    });
    await line.waitFor();
    // What's left before Building counts the line at once.
    await page.getByText(/1 of 4/u).waitFor();
    await line.click();
    await edit.fill("");
    await edit.press("Enter");
    await line.waitFor({ state: "detached" });
  },
);

await step(
  "project: loosen a boundary, then put it back to the stage's default",
  async () => {
    // Each surface is one chip; its menu holds the four settings.
    const money = () =>
      page.getByRole("button", { name: /^Agents and Money:/u });
    await money().click();
    await page.getByRole("menuitemradio", { name: /^Ask first/u }).click();
    await page
      .getByRole("button", { name: "Agents and Money: Ask first" })
      .waitFor();
    await page.reload();
    await page
      .getByRole("button", { name: "Agents and Money: Ask first" })
      .click();
    await page
      .getByRole("menuitemradio", { name: /^Ask first/u, checked: true })
      .waitFor();
    await page
      .getByRole("menuitem", { name: /^Back to the stage’s default/u })
      .click();
    await page
      .getByRole("button", { name: "Agents and Money: Never" })
      .waitFor();
  },
);

await step("project: add to a group and remove it", async () => {
  const input = page
    .getByRole("combobox", { name: "Add to a group" })
    .or(page.getByRole("textbox", { name: "Add to a group" }));
  await input.fill("Studio");
  await input.press("Enter");
  await page.getByRole("button", { name: "Remove from Studio" }).waitFor();
  await page.getByRole("button", { name: "Remove from Studio" }).click();
  await page
    .getByRole("button", { name: "Remove from Studio" })
    .waitFor({ state: "detached" });
});

await step("project: run a skill on this project", async () => {
  await page.getByRole("button", { name: "Run a skill" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByText(/sent out/u).waitFor();
  await page.getByText("Runs here").waitFor();
});

await step(
  "project: public sheet switch moves at once, both ways",
  async () => {
    await page.getByRole("button", { name: /^Private$|shown$/u }).click();
    const sw = page.getByRole("switch").first();
    const before = await sw.getAttribute("aria-checked");
    await sw.click();
    // It moves before the server answers.
    await page.waitForFunction(
      (was) =>
        document
          .querySelector("[role=switch]")
          ?.getAttribute("aria-checked") !== was,
      before,
      { timeout: 500 },
    );
    await page
      .getByText(before === "true" ? "Hidden" : "Shown")
      .first()
      .waitFor({ state: "attached" });
    await sw.click();
    await page.waitForFunction(
      (was) =>
        document
          .querySelector("[role=switch]")
          ?.getAttribute("aria-checked") === was,
      before,
      { timeout: 500 },
    );
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: /close/iu }).last().click();
  },
);

await step(
  "project: pause, then quickly make active again, and it sticks",
  async () => {
    await page.getByRole("radio", { name: "Paused" }).click();
    // The control answers at once, before the save comes back.
    await page
      .getByRole("radio", { name: "Paused", checked: true })
      .waitFor({ timeout: 500 });
    await page.getByRole("radio", { name: "Active" }).click();
    await page.waitForTimeout(2500);
    await page.reload();
    await page.getByRole("radio", { name: "Active", checked: true }).waitFor();
  },
);

await step("project: run jobs stay out of History", async () => {
  const history = page.locator("section[aria-labelledby=history]");
  if ((await history.getByText(/Run seo/u).count()) > 0) {
    throw new Error("a run's task shows in History");
  }
});

await step("project: breadcrumb back to Projects", async () => {
  await page
    .locator("main")
    .getByRole("link", { name: "Projects" })
    .first()
    .click();
  await page.waitForURL(/app\/portfolio/u);
});

await step(
  "board: keys move between projects and open one in place",
  async () => {
    await board();
    await page.keyboard.press("/");
    const searchFocused = await page.evaluate(() =>
      document.activeElement?.getAttribute("aria-label"),
    );
    if (searchFocused !== "Search every project")
      throw new Error("/ did not focus search");
    await page.keyboard.press("Escape");
    await page.locator("a[data-row-link]").first().focus();
    await page.keyboard.press("j");
    await page.keyboard.press("j");
    const second = await page.evaluate(() =>
      document.activeElement?.getAttribute("data-row-link"),
    );
    const third = await page
      .locator("a[data-row-link]")
      .nth(2)
      .getAttribute("data-row-link");
    if (second !== third) throw new Error("j did not move down two rows");
    await page.keyboard.press("x");
    await page
      .getByRole("link", { name: /^Open / })
      .first()
      .waitFor();
    await page.keyboard.press("x");
    await page.keyboard.press("Enter");
    await page.waitForURL(/app\/p\//u);
  },
);

await step("board: your call answers and handed items finish", async () => {
  await board();
  const calls = page.locator("section[aria-labelledby=calls-title] li");
  if ((await calls.count()) === 0) {
    await page.getByText("Nothing needs you.").waitFor();
    return;
  }
  const first = calls.first();
  const answer = first.getByRole("button", { name: "Answer" });
  if (await answer.count()) {
    await answer.click();
    await first.getByRole("textbox").fill("Yes. Decided in the journey.");
    await first.getByRole("button", { name: "Answer" }).last().click();
    await page.getByText("Answered").waitFor();
  }
});

await step("tidy: archive the journey's project", async () => {
  await page.goto(projectUrl);
  await page.getByRole("radio", { name: "Archived" }).click();
  await page.waitForTimeout(1500);
  await page.reload();
  await page.getByRole("radio", { name: "Archived", checked: true }).waitFor();
});

console.log(
  `\n${width}px: ${results.filter((r) => r.ok).length}/${results.length} steps passed\n`,
);
for (const r of results) {
  console.log(
    `${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.note ? `\n      ${r.note}` : ""}`,
  );
}
await browser.close();
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
