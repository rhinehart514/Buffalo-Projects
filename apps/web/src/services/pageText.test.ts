import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

import { JSDOM } from "jsdom";
import TurndownService from "turndown";
import { describe, expect, it } from "vitest";

import { htmlToMarkdown, htmlToText } from "./pageText";

const PAGE = "https://employer.example/careers/openings?page=2";
const markdown = (html: string) => htmlToMarkdown(html, PAGE);

describe("page text", () => {
  it("makes links absolute against the page's address", () => {
    expect(markdown('<a href="/jobs/1">One</a>')).toBe(
      "[One](https://employer.example/jobs/1)",
    );
    expect(markdown('<a href="2">Two</a>')).toBe(
      "[Two](https://employer.example/careers/2)",
    );
    expect(markdown('<a href="https://other.example/3">Three</a>')).toBe(
      "[Three](https://other.example/3)",
    );
  });

  it("reads a page's own base address first", () => {
    expect(markdown('<base href="/board/"><a href="4">Four</a>')).toBe(
      "[Four](https://employer.example/board/4)",
    );
    expect(markdown('<base href="https://["><a href="4">Four</a>')).toBe(
      "[Four](https://employer.example/careers/4)",
    );
  });

  it("never carries one page's address into the next", () => {
    markdown('<base href="https://first.example/"><a href="5">Five</a>');
    expect(
      htmlToMarkdown('<a href="6">Six</a>', "https://second.example/"),
    ).toBe("[Six](https://second.example/6)");
  });

  it("drops addresses that run code and keeps the words", () => {
    expect(markdown('<a href="javascript:go()">Apply</a>')).toBe("Apply");
    expect(markdown('<p>Logo <img src="data:image/png;base64,AA"></p>')).toBe(
      "Logo",
    );
  });

  it("reads the main text without menus, scripts or styles", () => {
    const html =
      "<style>a{border: inherit}</style><nav>Menu</nav><main><h1>Baker</h1><script>x()</script><p>Early  shift</p></main><footer>Legal</footer>";
    expect(markdown(html)).toBe("# Baker\n\nEarly shift");
    expect(htmlToText(html)).toBe("BakerEarly shift");
  });

  it("measures what each way of reading a page keeps", async () => {
    setFlagsFromString("--expose-gc");
    const collect = runInNewContext("gc") as () => void;
    const used = () => {
      collect();
      return process.memoryUsage().heapUsed / 1_048_576;
    };
    const page = `<main>${"<p>Run the <b>line</b> on second shift.</p>".repeat(40)}</main>`;
    const NOISE = "script, style, nav";
    const { window } = new JSDOM("");
    const parser = new window.DOMParser();
    const kept = window.document;
    const parse = () => parser.parseFromString(page, "text/html");
    const ways: Record<string, () => void> = {
      "window each, no query": () => void new JSDOM(page).window.document,
      "window each, query": () =>
        void new JSDOM(page).window.document.querySelectorAll(NOISE),
      "window each, query, close": () => {
        const each = new JSDOM(page).window;
        each.document.querySelectorAll(NOISE);
        each.close();
      },
      "shared window, no query": () => void parse(),
      "shared window, query": () => void parse().querySelectorAll(NOISE),
      "one document, query": () => {
        kept.body.innerHTML = page;
        kept.querySelectorAll(NOISE);
      },
      "turndown only": () => void new TurndownService().turndown(page),
      "current htmlToMarkdown": () => void markdown(page),
    };
    const lines: string[] = [];
    for (const [name, read] of Object.entries(ways)) {
      read();
      await new Promise((resolve) => setTimeout(resolve, 20));
      const before = used();
      const started = performance.now();
      for (let count = 0; count < 200; count += 1) {
        read();
      }
      const ms = performance.now() - started;
      const inLoop = used() - before;
      await new Promise((resolve) => setTimeout(resolve, 20));
      lines.push(
        `MEASURE ${name}: in loop ${inLoop.toFixed(1)} MB, after ${(used() - before).toFixed(1)} MB, ${ms.toFixed(0)} ms`,
      );
    }
    console.warn(lines.join("\n"));
    expect(lines).toHaveLength(8);
  });
});
