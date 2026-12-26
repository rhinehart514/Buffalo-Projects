# Capabilities

An experiment (12/26), off until `CAPABILITIES_OPEN` names what to open. A capability is one thing the site can do, written once in `apps/web/src`. An agent, a developer, a page and every other capability can then use it, with no code for each.

## Make one

`src/capabilities/<name>/capability.ts`, then one line in `src/capabilities/all.ts`:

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

It is now at `POST /api/lab/inches_to_feet` (and `GET`, when it only reads), a tool on `/api/lab/mcp`, a working page at `/lab/inches_to_feet`, in `GET /api/lab`, and usable by any other.

- **`effect`** decides the rules everywhere. `reads` changes nothing. `keeps` remembers something for whoever has its link. `acts` changes something a person will notice: give `asks`, the exact words its owner is shown and `hashKey()` of the owner's key. Nothing runs until that person says yes on a page; an agent can only ask. Give `undo` when it can be put back.
- **`input` and `output`** are zod. The answer has whatever shape suits it. What isn't in `output` never leaves.
- **`means("town", …)`** tags a field with one of the shared `KINDS` (`src/kernel/shape.ts`). That tag is all it takes for others to find it, feed it and use its answer.
- **`ctx.call(other, input)`** uses another capability, typed. **`ctx.shelf`** is this one's own memory (`read`, `change`); `live` names the shelf id whose changes make its answer new, and then `?live=1` streams it.
- Fail by throwing `new CannotCall("input", "what was wrong and what would work")`.

## Give it a screen

A capability has a plain page from the start. For its own, write a client component and add a line to `src/capabilities/views.tsx`. It owns the whole pane and may do anything: `ask<typeof convert>("inches_to_feet", { inches: 30 })` and `watch(…)` from `src/capabilities/client.ts` are typed, and a pure function can be imported and run in the browser with no request at all.

## Join them

- **Beside an answer:** `GET /api/lab/find_places_to_sell?with=forecast` adds each place's forecast under `added`. The answer itself never changes, and one that fails leaves its reason.
- **As steps:** `run_steps` runs several as one from plain data, or `makeFromSteps` turns that data into a capability like any other. Nothing runs until all of it checks out.
- **Find them:** `find_capabilities` says what there is, what each takes and gives, and what can follow it.

The contract is `src/kernel/`. It names no capability and no screen.
