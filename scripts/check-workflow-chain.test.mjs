import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const readWorkflow = (name) =>
  readFile(new URL(`../.github/workflows/${name}`, import.meta.url), "utf8");

test("jobs refresh dispatches CI for the exact commit it pushed", async () => {
  const workflow = await readWorkflow("jobs-refresh.yml");

  assert.match(workflow, /permissions:\n  actions: write\n  contents: write/);
  assert.match(
    workflow,
    /git add -- \\\n            apps\/web\/src\/data\/jobs-snapshot\.json \\\n            apps\/web\/src\/data\/job-organizations-snapshot\.json/,
  );
  assert.match(
    workflow,
    /apps\/web\/src\/data\/jobs-snapshot\.json \| apps\/web\/src\/data\/job-organizations-snapshot\.json/,
  );
  assert.match(workflow, /Refusing to commit unexpected generated path/);
  assert.match(workflow, /published_sha="\$\(git rev-parse HEAD\)"/);
  assert.match(workflow, /echo "sha=\$published_sha" >> "\$GITHUB_OUTPUT"/);
  assert.match(workflow, /if: steps\.publish\.outputs\.changed == 'true'/);
  assert.match(
    workflow,
    /repos\/\$\{GITHUB_REPOSITORY\}\/actions\/workflows\/ci\.yml\/dispatches/,
  );
  assert.match(workflow, /-f "ref=\$DEFAULT_BRANCH"/);
  assert.match(workflow, /-f "inputs\[release_sha\]=\$PUBLISHED_SHA"/);
});

test("dispatched CI validates only the requested current main commit", async () => {
  const workflow = await readWorkflow("ci.yml");

  assert.match(workflow, /workflow_dispatch:\n    inputs:\n      release_sha:/);
  assert.match(
    workflow,
    /release_sha:\n        description:[^\n]+\n        required: true/,
  );
  assert.match(
    workflow,
    /ref: \$\{\{ github\.event_name == 'workflow_dispatch' && inputs\.release_sha \|\| github\.sha \}\}/,
  );
  assert.match(workflow, /\[\[ "\$RELEASE_SHA" =~ \^\[0-9a-f\]\{40\}\$ \]\]/);
  assert.match(workflow, /EVENT_SHA: \$\{\{ github\.sha \}\}/);
  assert.match(workflow, /test "\$EVENT_SHA" = "\$RELEASE_SHA"/);
  assert.match(workflow, /test "\$\(git rev-parse HEAD\)" = "\$RELEASE_SHA"/);
  assert.match(
    workflow,
    /test "\$\(git rev-parse origin\/main\)" = "\$RELEASE_SHA"/,
  );
});

test("deployment accepts successful main CI dispatches and retains exact-head checks", async () => {
  const workflow = await readWorkflow("deploy.yml");

  assert.match(
    workflow,
    /github\.event\.workflow_run\.conclusion == 'success'/,
  );
  assert.match(workflow, /github\.event\.workflow_run\.event == 'push'/);
  assert.match(
    workflow,
    /github\.event\.workflow_run\.event == 'workflow_dispatch'/,
  );
  assert.match(workflow, /github\.event\.workflow_run\.head_branch == 'main'/);
  assert.match(
    workflow,
    /RELEASE_SHA: \$\{\{ github\.event\.workflow_run\.head_sha \}\}/,
  );
  assert.match(workflow, /test "\$\(git rev-parse HEAD\)" = "\$RELEASE_SHA"/);
  assert.match(
    workflow,
    /test "\$\(git rev-parse origin\/main\)" = "\$RELEASE_SHA"/,
  );
});
