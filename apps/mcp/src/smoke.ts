import { buffaloPrompts, buffaloTools, readBuffaloResource } from "./index.js";
import { createServer } from "node:http";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

const draft = buffaloTools["buffalo.draft_project"].handler({
  description:
    "I built a campus lab inventory tracker with a demo at https://github.com/example/lab-inventory.",
  templateType: "engineering",
  context: "The repo includes screenshots and a working prototype.",
});

assert(
  draft.project.templateType === "engineering",
  "draft_project kept template type",
);
assert(
  draft.markdown.includes("# I built a campus lab inventory tracker"),
  "draft_project returned markdown",
);

const density = buffaloTools["buffalo.check_density"].handler({
  markdown: draft.markdown,
});

assert(typeof density.score === "number", "check_density returned a score");
assert(Array.isArray(density.gapItems), "check_density returned gap data");

const suggestions = buffaloTools["buffalo.suggest_evidence"].handler({
  markdown: draft.markdown,
  context:
    "The latest demo is at https://loom.com/share/buffalo-demo and the repo has a merged pull request.",
});

assert(
  suggestions.some((item) => item.source.includes("loom.com")),
  "suggest_evidence found context URL",
);
const milestone = buffaloTools["buffalo.log_milestone"].handler({
  markdown: draft.markdown,
  title: "Shipped prototype",
  date: "2026-05-17",
});
assert(
  milestone.markdown.includes("Shipped prototype"),
  "log_milestone returned edited markdown",
);

const sectionLint = buffaloTools["buffalo.lint_section"].handler({
  markdown: draft.markdown,
  section: "Evidence",
});
assert(sectionLint.found, "lint_section found the requested section");
assert(
  typeof sectionLint.report.score === "number",
  "lint_section returned a score",
);

const comparison = buffaloTools["buffalo.compare_to_examples"].handler({
  markdown: draft.markdown,
  templateType: "engineering",
});
assert(comparison.examples.length > 0, "compare_to_examples returned examples");
assert(
  comparison.comparison.projectScore >= 0,
  "compare_to_examples returned comparison data",
);

const scan = await buffaloTools["buffalo.scan_repo"].handler({
  cwd: process.cwd(),
});
assert(scan.candidates.length >= 1, "scan_repo found at least one candidate");
assert(
  scan.candidates.every((c) => typeof c.key === "string" && c.key.length > 0),
  "scan_repo candidates have stable keys",
);

const hostedProject = {
  ...draft.project,
  id: "project-1",
  builderId: "builder-1",
  createdAt: draft.project.createdAt.toISOString(),
  lastActiveAt: draft.project.lastActiveAt.toISOString(),
};
const hostedServer = createServer((request, response) => {
  response.setHeader("content-type", "application/json");

  if (request.headers.authorization !== "Bearer bp_smoke") {
    response.statusCode = 401;
    response.end(JSON.stringify({ error: "Unauthorized" }));
    return;
  }

  if (request.url === "/api/builder/projects") {
    if (request.method === "POST") {
      response.statusCode = 201;
      response.end(JSON.stringify({ project: { id: "new-1", slug: "new-1" } }));
      return;
    }
    response.end(JSON.stringify({ projects: [hostedProject] }));
    return;
  }

  if (request.url === "/api/builder/projects/project-1") {
    response.end(JSON.stringify({ project: hostedProject }));
    return;
  }

  response.statusCode = 404;
  response.end(JSON.stringify({ error: "Not found" }));
});
const hostedBaseUrl = await new Promise<string>((resolve) => {
  hostedServer.listen(0, "127.0.0.1", () => {
    const address = hostedServer.address();

    if (!address || typeof address === "string") {
      throw new Error("Smoke server did not start.");
    }

    resolve(`http://127.0.0.1:${address.port}`);
  });
});
const listed = await buffaloTools["buffalo.list_projects"].handler({
  baseUrl: hostedBaseUrl,
  token: "bp_smoke",
});
const fetched = await buffaloTools["buffalo.get_project"].handler({
  baseUrl: hostedBaseUrl,
  token: "bp_smoke",
  projectId: "project-1",
});
const added = await buffaloTools["buffalo.add_projects"].handler({
  baseUrl: hostedBaseUrl,
  token: "bp_smoke",
  projects: [{ title: "Lab Inventory", description: "A scanned project." }],
});
hostedServer.close();

assert(listed.projects.length === 1, "list_projects returned hosted projects");
assert(
  fetched.project?.id === "project-1",
  "get_project returned hosted project",
);
assert(added.created.length === 1, "add_projects created a project");
assert(
  added.created[0]?.url.includes("/app/new-1"),
  "add_projects returned the workspace URL",
);

assert(
  readBuffaloResource("buffalo://schema/project"),
  "schema resource is readable",
);
assert(readBuffaloResource("buffalo://rubric"), "rubric resource is readable");
assert(
  readBuffaloResource("buffalo://templates/engineering"),
  "template resource is readable",
);
assert(
  Array.isArray(readBuffaloResource("buffalo://examples/engineering")),
  "examples resource is readable",
);
assert(
  buffaloPrompts["buffalo:intake"].includes("draft"),
  "intake prompt is registered",
);

console.log(
  JSON.stringify(
    {
      ok: true,
      tools: Object.keys(buffaloTools),
      prompts: Object.keys(buffaloPrompts),
      densityScore: density.score,
      suggestions: suggestions.length,
      comparisonExamples: comparison.examples.length,
      hostedProjects: listed.projects.length,
    },
    null,
    2,
  ),
);
