/**
 * Reading text off an employer's own HTML page: a cell's words, and a
 * block's words with its paragraphs, list items and headings kept on their
 * own lines.
 */

/** One element's text with runs of whitespace folded to single spaces. */
export function cellText(element: Element | null | undefined): string {
  return (element?.textContent ?? "").replace(/\s+/gu, " ").trim();
}

const BLOCKS = new Set([
  "ADDRESS",
  "DIV",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "LI",
  "P",
  "TR",
  "UL",
  "OL",
]);

/**
 * The element's text with each block on its own line. Script and style
 * content is left out.
 */
export function blockText(element: Element | null | undefined): string {
  const lines: string[] = [];
  let line = "";
  const flush = () => {
    const text = line.replace(/[ \t\u00a0]+/gu, " ").trim();
    if (text) {
      lines.push(text);
    }
    line = "";
  };
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      line += node.textContent ?? "";
      return;
    }
    if (node.nodeType !== 1) {
      return;
    }
    const child = node as Element;
    if (child.tagName === "SCRIPT" || child.tagName === "STYLE") {
      return;
    }
    if (child.tagName === "BR") {
      flush();
      return;
    }
    const block = BLOCKS.has(child.tagName);
    if (block) {
      flush();
    }
    for (const inner of child.childNodes) {
      walk(inner);
    }
    if (block) {
      flush();
    }
  };
  if (element) {
    walk(element);
  }
  flush();
  return lines.join("\n");
}
