import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

import { JSDOM } from "jsdom";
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

  it("frees each page inside one unbroken loop", () => {
    setFlagsFromString("--expose-gc");
    const collect = runInNewContext("gc") as () => void;
    const used = () => {
      collect();
      return process.memoryUsage().heapUsed / 1_048_576;
    };
    const page = `<main>${"<p>Run the <b>line</b> on second shift.</p>".repeat(40)}</main>`;
    markdown(page);
    const before = used();
    for (let read = 0; read < 300; read += 1) {
      markdown(page);
    }
    const shared = used() - before;
    const start = used();
    for (let read = 0; read < 300; read += 1) {
      const { document } = new JSDOM(page, { url: PAGE }).window;
      void document.querySelector("main")?.innerHTML;
    }
    console.warn(
      `MEASURE shared ${shared.toFixed(1)} MB, window each ${(used() - start).toFixed(1)} MB for 300 pages`,
    );
    // A window for each page held about half a megabyte until the loop ended.
    expect(used() - before).toBeLessThan(40);
  });
});
