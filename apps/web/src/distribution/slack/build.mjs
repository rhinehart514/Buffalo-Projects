import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Freeze the actual application composition and its pinned existing dependencies. */
export async function buildSlackService(output) {
  const origin = dirname(fileURLToPath(import.meta.url));
  const require = createRequire(import.meta.url);
  const compiler = createRequire(require.resolve("tsx/package.json"))(
    "esbuild",
  );
  await compiler.build({
    entryPoints: [join(origin, "bot.mjs")],
    outfile: output,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node24",
    tsconfig: resolve(origin, "../../../tsconfig.json"),
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
    },
    logLevel: "silent",
  });
}
