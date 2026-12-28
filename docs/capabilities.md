# Capabilities

A capability is one thing Buffalo Projects can do, written once in the domain that knows it. A page, the API, an agent on `/mcp` and every other capability then use that one. New public reads and new changes start here; never write a rule in a page, a route or a tool.

## Make one

`src/<domain>/capability.ts`, then one line in `src/capabilities/all.ts`:

```ts
export const convert = defineCapability({
  name: "inches_to_feet",
  title: "Inches to feet",
  about: "For someone, or an agent, deciding whether to use it.",
  by: "Buffalo Projects",
  effect: "reads",
  input: z.strictObject({ inches: z.number().positive().describe("Length.") }),
  output: z.object({ feet: z.number() }),
  run: ({ inches }) => ({ feet: inches / 12 }),
});
```

It is now at `POST /api/capabilities/inches_to_feet` (and `GET`, when it only reads), in `GET /api/capabilities`, in `GET /api/openapi.json` for tools that read OpenAPI, on a working page at `/developers/inches_to_feet`, and usable by any other. A server page calls `openKernel().call(convert, { inches: 30 })`; a client component calls `ask<typeof convert>(…)` from `src/capabilities/client.ts`. Both are typed.

To offer it to agents, add `registerCapabilityTool(server, kernel, convert)` in `adapters/mcp/publicServer.ts` and its name in `publicTools.json`. That is a choice each time: agents read the whole list on every turn, and tests hold it to 34,000 characters, 58,000 with a key. Say in its description only what its fields don't.

- **`effect`** decides the rules everywhere. `reads` changes nothing, and the kernel stops it from using anything that does. `keeps` remembers something. `acts` changes something another person will notice: give `asks`, the exact words and who may say yes (`personOwner(uid)`). The person themselves can do it at once; their agent can only ask, and nothing runs until they say yes. Give `undo` when it can be put back. Hand `ctx.once` to whoever does the thing, so a second try of the same yes can't do it twice. A yes that was cut off reads as `unsure`, never as failed.
- **`needs`** says it is somebody's own: they are signed in, and their agent's key holds that scope. Read them with `whoIn(ctx)`. Without `needs`, `ctx.who` is always null, because the answer may be cached for everybody. A public one can't use one that `needs` somebody. Whether they may open one particular project is still `authorize()`.
- **`ctx.from`** is the address asking, for something that counts how often one may (`report_job_issue`; over budget is `new CannotCall("too-many", …)`, a 429). Null in anything that only reads, and for a page on another site.
- **`open`** is its gate, when it has one. Shut, it is nowhere, even for code that holds it.
- **`outside`** says it reads somebody else's server as it is asked. Its answers are never cached at `/api/capabilities`, and asking there, alone or inside another, spends the small budget the records routes have.
- **`idempotent`** is for one that `keeps`: asked the same thing again, it leaves nothing more.
- **Other sources in a test, or for one request:** export a function that makes it, with the real sources as defaults (`federalFundingCapability({ read })`), and hand the result to `openKernel({ instead })`.
- **`input` and `output`** are zod. What isn't in `output` never leaves.
- **`means("town", …)`** tags a field with one of the shared `KINDS` (`src/kernel/shape.ts`), so others can find it, feed it and use its answer.
- **`ctx.call(other, input)`** uses another capability, typed. **`ctx.shelf`** is this one's own short memory, shared by every server and gone a week after its last change; `live` names the shelf id whose changes make its answer new, and then `?live=1` streams it. A person's lasting things belong under their account in the domain that owns them, so deleting the account deletes them.
- Fail by throwing `new CannotCall("input", "what was wrong and what would work")`.

When a request brings its own parts (a model, a reader, a store), write a function that makes the capability, export the everyday one it makes, and hand the special one to `openKernel({ instead: [ … ] })`. `search/jobs/capability.ts` does this.

In an address, a list of set choices is written `topic=tech,startups`, or the parameter is said again. Every other list is JSON.

`capabilities/capabilities.test.ts` asks every public one the same questions as an agent, an app and a page, and fails when the answers differ. Add a new one's questions to `ASKED`.

## Join them

- **Beside an answer:** `?with=<name>` adds another capability's answer under `added`, for each part of the first it fits. The answer itself never changes, and one that fails leaves its reason.
- **As steps:** `POST /api/capabilities/run_steps` runs several that read as one from plain data. Nothing runs until all of it checks out.
- **Find them:** `find_capabilities` says what there is, what each takes and gives, and what can follow it.
