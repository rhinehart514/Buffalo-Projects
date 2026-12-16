/**
 * Reads the design tokens out of foundations.css and writes changed values
 * back into it. Pure text in, text out, so the tuning pane's dev route and
 * its tests share one parser. Only declarations directly inside the `@theme`
 * block and the top-level `:root` block count as tokens; a namespace reset
 * (`--color-*: initial`) and anything nested (keyframes, `@layer base`) is not.
 */

export interface Token {
  name: string;
  /** The source value with its whitespace collapsed, as the pane shows it. */
  value: string;
  /** The heading it sits under in the file: "Color", "Type", "Duration". */
  group: string;
  /** Offsets of the raw value in the file, from after the colon to the semicolon. */
  start: number;
  end: number;
}

const DECLARATION = /^--[a-z0-9-]+(?=\s*:)/u;
const TOKEN_BLOCKS = new Set(["@theme", ":root"]);

function capitalized(text: string) {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/** A one-line comment after a blank line names the group under it ("Color"). */
function headingOf(comment: string, before: string) {
  const text = comment.slice(2, -2).trim();
  const afterBlank = /(\n[ \t]*\n|\{[ \t]*\n)[ \t]*$/u.test(before);
  if (!afterBlank || text.includes("\n") || text.length > 40) {
    return null;
  }
  return text.split(":")[0]?.trim() ?? null;
}

/** Where the value starting at `from` ends: the `;` outside any parentheses. */
function valueEnd(css: string, from: number) {
  let depth = 0;
  for (let index = from; index < css.length; index += 1) {
    const char = css[index];
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
    } else if (char === ";" && depth === 0) {
      return index;
    } else if (char === "}") {
      return -1;
    }
  }
  return -1;
}

export function parseTokens(css: string): Token[] {
  const tokens: Token[] = [];
  let depth = 0;
  let block: string | null = null;
  let group = "";
  let runStart = true;
  let selectorStart = 0;
  let index = 0;
  while (index < css.length) {
    if (css.startsWith("/*", index)) {
      const close = css.indexOf("*/", index + 2);
      const end = close === -1 ? css.length : close + 2;
      if (depth === 1 && block === "@theme") {
        const heading = headingOf(css.slice(index, end), css.slice(0, index));
        if (heading) {
          group = heading;
        }
      }
      index = end;
      if (depth === 0) {
        selectorStart = index;
      }
      continue;
    }
    const char = css[index];
    if (char === "{") {
      if (depth === 0) {
        block = css.slice(selectorStart, index).trim();
        group = block === "@theme" ? "Theme" : "";
        runStart = true;
      }
      depth += 1;
      index += 1;
      continue;
    }
    if (char === "}") {
      depth -= 1;
      index += 1;
      if (depth === 0) {
        block = null;
        selectorStart = index;
      }
      continue;
    }
    if (
      depth === 1 &&
      block !== null &&
      TOKEN_BLOCKS.has(block) &&
      char === "-"
    ) {
      const name = DECLARATION.exec(css.slice(index, index + 80))?.[0];
      if (name) {
        const colon = css.indexOf(":", index + name.length);
        const end = valueEnd(css, colon + 1);
        if (end === -1) {
          break;
        }
        // In :root a blank line starts a new run, named for its first token.
        if (block === ":root" && runStart) {
          group = capitalized(name.slice(2).split("-")[0] ?? name);
        }
        tokens.push({
          name,
          value: collapse(css.slice(colon + 1, end)),
          group,
          start: colon + 1,
          end,
        });
        runStart = false;
        index = end + 1;
        continue;
      }
    }
    if (depth === 1 && block === ":root" && char === "\n") {
      const nextLine = /^\n[ \t]*\n/u.test(css.slice(index, index + 64));
      if (nextLine) {
        runStart = true;
      }
    }
    index += 1;
  }
  return tokens;
}

/** One line, single spaces, no space just inside parentheses. */
export function collapse(value: string) {
  return value
    .replace(/\s+/gu, " ")
    .replace(/\(\s+/gu, "(")
    .replace(/\s+\)/gu, ")")
    .replace(/,\s*\)/gu, ")")
    .trim();
}

/** What a written value may not hold: it would end the declaration or open a block or comment. */
const UNSAFE_VALUE = /[;{}\n\r\\<>]|\/\*|\*\//u;

export function safeValue(value: string) {
  return (
    value.trim().length > 0 && value.length <= 400 && !UNSAFE_VALUE.test(value)
  );
}

export type WriteResult =
  | { ok: true; css: string; written: string[] }
  | { ok: false; error: string };

/**
 * Replaces only the named tokens' values, leaving every other byte as it was.
 * Refuses the whole write if any name is not a token or any value is unsafe.
 */
export function writeTokens(
  css: string,
  changes: Record<string, string>,
): WriteResult {
  const byName = new Map(parseTokens(css).map((token) => [token.name, token]));
  const edits: { token: Token; value: string }[] = [];
  for (const [name, value] of Object.entries(changes)) {
    const token = byName.get(name);
    if (!token) {
      return { ok: false, error: `${name} is not a token in foundations.css` };
    }
    if (!safeValue(value)) {
      return { ok: false, error: `${name}: that value cannot be written` };
    }
    edits.push({ token, value: value.trim() });
  }
  // Last edit first, so earlier offsets still hold.
  edits.sort((left, right) => right.token.start - left.token.start);
  let next = css;
  for (const { token, value } of edits) {
    next = `${next.slice(0, token.start)} ${value}${next.slice(token.end)}`;
  }
  return {
    ok: true,
    css: next,
    written: edits.map(({ token }) => token.name).reverse(),
  };
}
