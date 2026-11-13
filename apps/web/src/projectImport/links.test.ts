import { describe, expect, it } from "vitest";

import { linkedId, readLinkedProject } from "./links";

const NOW = new Date("2026-11-10T15:00:00Z");
const page = (html: string, init: ResponseInit = {}) =>
  new Response(html, { headers: { "Content-Type": "text/html" }, ...init });

describe("a project added by its address", () => {
  it("is what its own page says it is", async () => {
    const asked: string[] = [];
    const read = await readLinkedProject(
      "ziggys.example.com/menu#top",
      NOW,
      async (url) => {
        asked.push(String(url));
        return page(
          `<title>Menu | Ziggy&#39;s</title>
           <meta property="og:site_name" content="Ziggy&#39;s Taco &amp; Sub">
           <meta name="description" content="Tacos and subs on Hertel.">
           <meta property="og:image" content="/menu.png">
           <link rel="icon" href="/favicon.png">`,
        );
      },
    );
    expect(asked).toEqual(["https://ziggys.example.com/menu"]);
    expect(read).toMatchObject({
      project: {
        fullName: "link/ziggys.example.com-menu",
        name: "Ziggy's Taco & Sub",
        owner: "link",
        description: "Tacos and subs on Hertel.",
        liveUrl: "https://ziggys.example.com/menu",
        pictureUrl: "https://ziggys.example.com/menu.png",
        iconUrl: "https://ziggys.example.com/favicon.png",
        commits30d: 0,
        people: [],
      },
    });
  });

  it("falls back to the title, then to the address", async () => {
    const titled = await readLinkedProject("shop.example.com", NOW, async () =>
      page("<title> A  Shop </title>"),
    );
    const bare = await readLinkedProject("shop.example.com", NOW, async () =>
      page("<p>hi</p>"),
    );
    expect("project" in titled && titled.project.name).toBe("A Shop");
    expect("project" in bare && bare.project.name).toBe("shop.example.com");
  });

  it("refuses an address that is not public, and says when a page did not answer", async () => {
    const never = async () => {
      throw new Error("must not be asked");
    };
    expect(
      await readLinkedProject("http://localhost:3000", NOW, never),
    ).toEqual({ problem: "not-public" });
    expect(await readLinkedProject("10.0.0.1", NOW, never)).toEqual({
      problem: "not-public",
    });
    expect(
      await readLinkedProject("gone.example.com", NOW, async () =>
        page("", { status: 404 }),
      ),
    ).toEqual({ problem: "no-answer" });
  });

  it("reads names a page encoded once or twice", async () => {
    const read = await readLinkedProject(
      "printfresh.example.com",
      NOW,
      async () =>
        page(
          `<meta property="og:title" content="Print Fresh (&amp;#064;printfresh) &amp;#x2022; Buffalo &amp;amp; Tonawanda">`,
        ),
    );
    expect("project" in read && read.project.name).toBe(
      "Print Fresh (@printfresh) • Buffalo & Tonawanda",
    );
  });

  it("keeps a walled page under its address and never takes the wall's title", async () => {
    const recaptcha = await readLinkedProject(
      "linkedin.com/in/dana-k",
      NOW,
      async () => page("<title>Checking your browser - reCAPTCHA</title>"),
    );
    const refused = await readLinkedProject(
      "etsy.com/shop/BuffaloPrint",
      NOW,
      async () => page("Forbidden", { status: 403 }),
    );
    expect(recaptcha).toMatchObject({
      walled: true,
      project: {
        name: "linkedin.com/in/dana-k",
        description: null,
        pictureUrl: null,
        liveStatus: null,
      },
    });
    expect(refused).toMatchObject({
      walled: true,
      project: {
        fullName: "link/etsy.com-shop-buffaloprint",
        name: "etsy.com/shop/BuffaloPrint",
      },
    });
  });

  it("gives the same address the same id", () => {
    expect(linkedId(new URL("https://www.Shop.example.com/"))).toBe(
      "link/shop.example.com",
    );
  });
});
