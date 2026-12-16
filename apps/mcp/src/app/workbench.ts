/**
 * The card workbench's host page (`pnpm cards`), never shipped. It draws every
 * card with every fixture in `fixtures/<card>/<state>.json`, each in its own
 * iframe hosted through the standard MCP Apps host bridge, at chat widths and
 * in light and dark. A tool the card calls is answered from the fixture's
 * `calls`, or shown as "would call"; nothing leaves this page.
 */
import {
  AppBridge,
  PostMessageTransport,
  type McpUiHostContext,
  type McpUiStyles,
  type McpUiToolInputNotification,
} from "@modelcontextprotocol/ext-apps/app-bridge";
import type {
  CallToolRequest,
  CallToolResult,
} from "@modelcontextprotocol/sdk/types.js";

type CallArgs = CallToolRequest["params"]["arguments"];

/** A result written for people: `json` becomes the text block a tool returns. */
type FixtureResult = Partial<CallToolResult> & {
  json?: unknown;
  summary?: string;
};
interface Fixture {
  about?: string;
  input?: McpUiToolInputNotification["params"]["arguments"];
  result?: FixtureResult;
  cancelled?: boolean;
  calls?: { name: string; arguments?: CallArgs; result: FixtureResult }[];
}
/** What the server streams: the cards and fixtures, or why a build failed. */
type Update =
  | { kind: "manifest"; manifest: Manifest }
  | { kind: "error"; text: string };
interface Manifest {
  host: string;
  cards: {
    name: string;
    version: string;
    fixtures: { name: string; fixture: Fixture }[];
  }[];
}

const WIDTHS = [420, 360] as const;
const THEMES = ["light", "dark"] as const;
// Close to Claude's own chat colors; the cards read these through host styles.
const HOST_STYLES = {
  light: {
    "--color-background-primary": "#FAF9F5",
    "--color-background-secondary": "#F0EEE6",
    "--color-text-primary": "#141413",
  },
  dark: {
    "--color-background-primary": "#262624",
    "--color-background-secondary": "#30302E",
    "--color-text-primary": "#FAF9F5",
  },
};

function toolResult(result: FixtureResult): CallToolResult {
  const { json, summary, ...rest } = result;
  if (json === undefined) return { content: [], ...rest };
  return {
    ...rest,
    content: [
      ...(summary ? [{ type: "text" as const, text: summary }] : []),
      { type: "text" as const, text: JSON.stringify(json) },
    ],
  };
}

/** A fixture call answers when its name matches and each argument it names is equal. */
function matches(want: CallArgs, got: CallArgs): boolean {
  return Object.entries(want ?? {}).every(
    ([key, value]) => JSON.stringify(value) === JSON.stringify(got?.[key]),
  );
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text = "",
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text) element.textContent = text;
  return element;
}

function tile(
  into: HTMLElement,
  card: string,
  name: string,
  fixture: Fixture,
  width: number,
  theme: "light" | "dark",
  version: string,
): AppBridge {
  const figure = el("figure", `tile ${theme}`);
  const caption = el("figcaption", "", "");
  caption.append(
    el("b", "", `${card} / ${name}`),
    el("span", "", `${width}px · ${theme}`),
  );
  const frame = el("iframe", "");
  frame.title = `${card} ${name} ${width} ${theme}`;
  frame.style.width = `${width}px`;
  frame.style.height = "120px";
  const notes = el("ol", "notes");
  const note = (text: string) => notes.append(el("li", "", text));
  figure.append(caption, frame, notes);

  const context: McpUiHostContext = {
    theme,
    // SAFETY: the cards read only these three variables; real hosts send all of them.
    styles: { variables: HOST_STYLES[theme] as McpUiStyles },
    displayMode: "inline",
    availableDisplayModes: ["inline"],
    platform: width < 400 ? "mobile" : "web",
    containerDimensions: { maxWidth: width, maxHeight: 2000 },
    locale: "en-US",
    timeZone: "America/New_York",
  };
  const bridge = new AppBridge(
    null,
    { name: "card-workbench", version: "1.0.0" },
    {
      openLinks: {},
      serverTools: {},
      message: { text: {} },
      updateModelContext: { text: {} },
      logging: {},
    },
    { hostContext: context },
  );
  bridge.oncalltool = async ({ name: tool, arguments: args }) => {
    const answer = fixture.calls?.find(
      (call) => call.name === tool && matches(call.arguments, args),
    );
    const shown = `${tool}(${JSON.stringify(args ?? {})})`;
    if (answer) {
      note(`answered ${shown} from the fixture`);
      return toolResult(answer.result);
    }
    note(`would call ${shown}`);
    return {
      isError: true,
      content: [{ type: "text", text: `Workbench: no fixture for ${tool}.` }],
    };
  };
  bridge.onopenlink = async ({ url }) => {
    note(`would open ${url}`);
    return {};
  };
  bridge.onmessage = async ({ content }) => {
    const text = content
      .map((block) => (block.type === "text" ? block.text : `[${block.type}]`))
      .join(" ");
    note(`would post to the chat: ${text}`);
    return {};
  };
  bridge.onupdatemodelcontext = async () => {
    note("would update the agent's context");
    return {};
  };
  bridge.onrequestdisplaymode = async ({ mode }) => {
    note(`would switch to ${mode}`);
    return { mode: "inline" };
  };
  bridge.onloggingmessage = ({ level, data }) =>
    note(`log ${level}: ${JSON.stringify(data)}`);
  bridge.onsizechange = ({ height }) => {
    if (height) frame.style.height = `${Math.ceil(height)}px`;
  };
  bridge.oninitialized = () => {
    void (async () => {
      if (fixture.input)
        await bridge.sendToolInput({ arguments: fixture.input });
      if (fixture.cancelled) await bridge.sendToolCancelled({});
      else if (fixture.result)
        await bridge.sendToolResult(toolResult(fixture.result));
    })();
  };
  // Listen before the card loads: it says hello as soon as its script runs.
  into.append(figure);
  const view = frame.contentWindow!;
  void bridge.connect(new PostMessageTransport(view, view));
  // Each card is served with a CSP that blocks every connection.
  frame.src = `/card/${card}.html?v=${version}`;
  return bridge;
}

const sheet = document.getElementById("sheet")!;
const only = new URLSearchParams(location.search).get("only") ?? "";
const drawn = new Map<string, { version: string; bridges: AppBridge[] }>();

/** Draw one card's rows; a card whose bytes and fixtures did not change stays. */
function drawCard(card: Manifest["cards"][number]): void {
  const key = `${card.version}:${JSON.stringify(card.fixtures)}`;
  if (drawn.get(card.name)?.version === key) return;
  for (const bridge of drawn.get(card.name)?.bridges ?? []) void bridge.close();
  let group = sheet.querySelector<HTMLElement>(`[data-card="${card.name}"]`);
  if (!group) {
    group = el("div", "");
    group.dataset["card"] = card.name;
    sheet.append(group);
  }
  group.replaceChildren();
  const bridges: AppBridge[] = [];
  for (const { name, fixture } of card.fixtures) {
    if (only && !`${card.name}/${name}`.includes(only)) continue;
    const row = el("section", "row");
    const head = el("header", "");
    head.append(el("h2", "", `${card.name} / ${name}`));
    if (fixture.about) head.append(el("p", "", fixture.about));
    const tiles = el("div", "tiles");
    row.append(head, tiles);
    group.append(row);
    for (const width of WIDTHS)
      for (const theme of THEMES)
        bridges.push(
          tile(tiles, card.name, name, fixture, width, theme, card.version),
        );
  }
  drawn.set(card.name, { version: key, bridges });
}

let host = "";
new EventSource("/events").onmessage = (event: MessageEvent<string>) => {
  // SAFETY: the workbench server writes this from fixtures it has just parsed.
  const update = JSON.parse(event.data) as Update;
  if (update.kind === "error") {
    // A card that fails to build keeps its last drawing; the error shows on top.
    document.getElementById("error")!.textContent = update.text;
    return;
  }
  document.getElementById("error")!.textContent = "";
  // Only cards whose bytes or fixtures changed redraw; a new host page reloads.
  if (host && update.manifest.host !== host) location.reload();
  host = update.manifest.host;
  update.manifest.cards.forEach(drawCard);
};
