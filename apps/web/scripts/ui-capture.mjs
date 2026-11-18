/* global MutationObserver, clearTimeout, console, document, getComputedStyle, innerHeight, requestAnimationFrame, scrollTo, scrollX, scrollY, setTimeout */
/**
 * Browser side of the UI proof tools. Opens each route at each width in
 * headless Chromium (the repo's playwright dependency) in a state that is the
 * same on every run: reduced motion, light scheme, fixed clock, fixed time
 * zone, every route scrolled through once so lazy content loads, animations
 * finished or paused and transitions off. Pure logic is in ui-parity.mjs.
 */
import { readFileSync } from "node:fs";

import { chromium } from "playwright";

import {
  DEFAULT_BASE_URL,
  DEFAULT_ROUTES,
  DETAIL_ROUTES,
  STYLE_FIELDS,
  listFlag,
  pickDetailHref,
  widthsFlag,
} from "./ui-parity.mjs";

/** Elements whose rendering depends on network timing (map tiles), skipped by the walkers and masked in screenshots. */
export const UNSTABLE_SELECTORS = [".maplibregl-canvas-container", "canvas"];

const FREEZE_CSS = `*, *::before, *::after {
  transition: none !important;
  caret-color: transparent !important;
  scroll-behavior: auto !important;
}`;

/** Capture options shared by the three CLIs. */
export function captureOptions(flags) {
  const clock =
    flags.clock && flags.clock !== true ? flags.clock : defaultClock();
  if (Number.isNaN(Date.parse(clock))) {
    throw new Error(`--clock takes an ISO date, got "${clock}"`);
  }
  let routes = listFlag(flags.routes, DEFAULT_ROUTES);
  /** @type {Record<string, string>} */
  let resolved = {};
  if (flags["routes-from"] && flags["routes-from"] !== true) {
    const previous = JSON.parse(readFileSync(flags["routes-from"], "utf8"));
    resolved = previous.routes ?? {};
    routes = Object.keys(resolved);
  }
  return {
    base: String(
      flags.base && flags.base !== true ? flags.base : DEFAULT_BASE_URL,
    ).replace(/\/$/, ""),
    routes,
    resolved,
    widths: widthsFlag(flags.widths),
    clock,
    concurrency: Math.max(1, Number(flags.concurrency ?? 3) || 3),
    ignore: listFlag(flags.ignore, UNSTABLE_SELECTORS),
    signIn: signInFlag(flags["sign-in"]),
  };
}

/**
 * `--sign-in email:password` signs each width's browser in through /signin
 * first (an emulator account, such as the seeded builder), so signed-in
 * routes like /app can be captured.
 */
function signInFlag(value) {
  if (!value || value === true) return null;
  const at = String(value).indexOf(":");
  if (at < 1) {
    throw new Error(`--sign-in takes email:password, got "${value}"`);
  }
  return {
    email: String(value).slice(0, at),
    password: String(value).slice(at + 1),
  };
}

async function signIn(context, options) {
  const page = await context.newPage();
  try {
    await page.goto(`${options.base}/signin?redirect=%2Fapp`, {
      waitUntil: "domcontentloaded",
      timeout: 90_000,
    });
    // The page opens on the email-link door; the password form is behind
    // its own toggle.
    await page.getByRole("button", { name: "Use a password" }).click();
    await page.locator("#email").fill(options.signIn.email);
    await page.locator("#password").fill(options.signIn.password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL((url) => url.pathname.startsWith("/app"), {
      timeout: 60_000,
    });
    // The session cookie the middleware reads lands a moment after the
    // redirect; leaving before it would send every route back to /signin.
    for (let tries = 0; tries < 60; tries += 1) {
      const cookies = await context.cookies(options.base);
      if (cookies.some((cookie) => cookie.name === "buffalo-auth")) break;
      await page.waitForTimeout(500);
    }
  } finally {
    await page.close();
  }
}

/** Noon UTC today: two captures on the same day agree; pass --clock to pin it across days. */
function defaultClock() {
  return `${new Date().toISOString().slice(0, 10)}T12:00:00.000Z`;
}

function viewportHeight(width) {
  return width < 600 ? 844 : 900;
}

async function newContext(browser, width, clock) {
  const context = await browser.newContext({
    viewport: { width, height: viewportHeight(width) },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    colorScheme: "light",
    locale: "en-US",
    timezoneId: "America/New_York",
    serviceWorkers: "block",
  });
  await context.clock.setFixedTime(new Date(clock));
  return context;
}

/**
 * Resolve `:job`, `:event` and `:org` to the first detail link on their
 * listing pages, so both captures of a parity run land on the same records.
 */
async function resolveRoutes(browser, options) {
  const resolved = { ...options.resolved };
  const context = await newContext(browser, 1440, options.clock);
  try {
    for (const route of options.routes) {
      if (resolved[route]) continue;
      const detail = DETAIL_ROUTES[route];
      if (!detail) {
        resolved[route] = route;
        continue;
      }
      const page = await context.newPage();
      await page.goto(options.base + detail.listing, {
        waitUntil: "load",
        timeout: 60_000,
      });
      await page
        .waitForLoadState("networkidle", { timeout: 10_000 })
        .catch(() => {});
      const hrefs = await page.evaluate(() =>
        [...document.querySelectorAll("a[href]")].map((anchor) => {
          const url = new URL(anchor.href, document.baseURI);
          return url.origin === document.location.origin ? url.pathname : "";
        }),
      );
      await page.close();
      const href = pickDetailHref(hrefs, detail.prefix, detail.endsInId);
      if (!href) {
        console.warn(
          `No ${detail.prefix} link on ${detail.listing}; skipping ${route}`,
        );
        continue;
      }
      resolved[route] = href;
    }
  } finally {
    await context.close();
  }
  return resolved;
}

/** Load a route and bring it to a repeatable resting state. */
async function settle(page, url) {
  const response = await page.goto(url, { waitUntil: "load", timeout: 90_000 });
  await page
    .waitForLoadState("networkidle", { timeout: 15_000 })
    .catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    const frame = () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    const height = document.documentElement.scrollHeight;
    for (
      let y = 0, steps = 0;
      y < height && steps < 120;
      y += innerHeight / 2, steps += 1
    ) {
      scrollTo(0, y);
      await frame();
    }
    scrollTo(0, 0);
    await frame();
  });
  await page
    .waitForLoadState("networkidle", { timeout: 10_000 })
    .catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await domQuiet(page);
  // Under reduced motion: elements whose CSS still declares an animation of
  // 50ms or more (deterministic), and the animations and transitions of 50ms
  // or more running at this moment (a sample: one-shot motion may or may not
  // have ended yet).
  const { animationsReduced, animationsRunning } = await page.evaluate(() => {
    const seconds = (value) =>
      Math.max(
        ...value
          .split(",")
          .map(
            (part) =>
              Number.parseFloat(part) *
              (part.trim().endsWith("ms") ? 0.001 : 1),
          ),
      );
    let declared = 0;
    for (const element of document.querySelectorAll("*")) {
      const style = getComputedStyle(element);
      if (
        style.animationName !== "none" &&
        seconds(style.animationDuration) >= 0.05
      )
        declared += 1;
    }
    return {
      animationsReduced: declared,
      // Reduced-motion rules collapse durations to about 0.01ms; only motion
      // of 50ms or more is visible.
      animationsRunning: document
        .getAnimations()
        .filter(
          (animation) =>
            animation.playState === "running" &&
            Number(animation.effect?.getComputedTiming().duration) >= 50,
        ).length,
    };
  });
  await page.addStyleTag({ content: FREEZE_CSS });
  await page.evaluate(async () => {
    for (const animation of document.getAnimations()) {
      try {
        animation.finish();
      } catch {
        animation.pause();
        animation.currentTime = 0;
      }
    }
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
  return {
    status: response?.status() ?? 0,
    finalUrl: page.url(),
    animationsReduced,
    animationsRunning,
  };
}

/**
 * Wait until the DOM has not changed for `quietMs` (reveals scheduled with a
 * delay after scrolling into view, late data), up to `maxMs`.
 */
function domQuiet(page, quietMs = 600, maxMs = 6000) {
  return page.evaluate(
    ({ quiet, max }) =>
      new Promise((resolve) => {
        let timer = 0;
        const done = () => {
          observer.disconnect();
          clearTimeout(timer);
          clearTimeout(limit);
          resolve();
        };
        const observer = new MutationObserver(() => {
          clearTimeout(timer);
          timer = setTimeout(done, quiet);
        });
        observer.observe(document.documentElement, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
        timer = setTimeout(done, quiet);
        const limit = setTimeout(done, max);
      }),
    { quiet: quietMs, max: maxMs },
  );
}

/**
 * Visit every route at every width. `visit(page, info)` runs on the settled
 * page. Returns the resolved route map (label to path).
 */
export async function forEachPage(options, visit) {
  const browser = await chromium.launch();
  try {
    const resolved = await resolveRoutes(browser, options);
    const labels = options.routes.filter((route) => resolved[route]);
    for (const width of options.widths) {
      const context = await newContext(browser, width, options.clock);
      try {
        if (options.signIn) await signIn(context, options);
        const queue = [...labels];
        const worker = async () => {
          for (
            let label = queue.shift();
            label !== undefined;
            label = queue.shift()
          ) {
            const path = resolved[label];
            const page = await context.newPage();
            try {
              const info = await settle(page, options.base + path);
              await visit(page, { label, path, width, ...info });
              console.log(
                `  ${label === path ? path : `${label} ${path}`} @${width} ${info.status}`,
              );
            } finally {
              await page.close();
            }
          }
        };
        await Promise.all(Array.from({ length: options.concurrency }, worker));
      } finally {
        await context.close();
      }
    }
    return Object.fromEntries(labels.map((label) => [label, resolved[label]]));
  } finally {
    await browser.close();
  }
}

/**
 * Every visible element under body with a stable path key, its computed
 * values (STYLE_FIELDS order, as a name map), document-space box and own text.
 */
export function collectElements(page, ignore) {
  return page.evaluate(
    ({ fields, ignore: ignoreSelectors }) => {
      const skipped = new Set(
        ignoreSelectors.length
          ? document.querySelectorAll(ignoreSelectors.join(","))
          : [],
      );
      const unstableId =
        /[«»:]|_r_|^base-ui-|^radix-|^headlessui-|^react-aria|^mui-|\d{4,}/;
      const sides = (style, pattern) =>
        ["top", "right", "bottom", "left"]
          .map((side) => style.getPropertyValue(pattern.replace("*", side)))
          .join("/");
      const read = (style) => {
        const values = {};
        for (const field of fields) {
          switch (field) {
            case "borderWidth":
              values[field] = sides(style, "border-*-width");
              break;
            case "borderStyle":
              values[field] = sides(style, "border-*-style");
              break;
            case "borderColor":
              values[field] = sides(style, "border-*-color");
              break;
            case "borderRadius":
              values[field] = [
                style.borderTopLeftRadius,
                style.borderTopRightRadius,
                style.borderBottomRightRadius,
                style.borderBottomLeftRadius,
              ].join(" ");
              break;
            case "outline":
              values[field] =
                `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} ${style.outlineOffset}`;
              break;
            case "padding":
              values[field] = sides(style, "padding-*");
              break;
            case "margin":
              values[field] = sides(style, "margin-*");
              break;
            default:
              values[field] = style[field] ?? "";
          }
        }
        return values;
      };
      const controlKind = (element, style) => {
        if (
          element.matches(
            "button,input,select,textarea,[role=button],[role=tab],[role=checkbox],[role=switch]",
          )
        ) {
          const type = element.getAttribute("type");
          return element.tagName.toLowerCase() + (type ? `:${type}` : "");
        }
        if (
          element.tagName === "A" &&
          Number.parseFloat(style.paddingLeft) >= 10 &&
          (style.backgroundColor !== "rgba(0, 0, 0, 0)" ||
            Number.parseFloat(style.borderTopWidth) > 0)
        ) {
          return "a";
        }
        return null;
      };
      const ownText = (element) => {
        let text = "";
        for (const node of element.childNodes) {
          if (node.nodeType === 3) text += node.textContent;
        }
        text = text.replace(/\s+/g, " ").trim();
        const placeholder = element.getAttribute("placeholder");
        if (!text && placeholder) text = `[placeholder] ${placeholder}`;
        return text.slice(0, 80);
      };
      const records = [];
      const seen = new Map();
      const round = (value) => Math.round(value * 100) / 100;
      const walk = (parent, prefix) => {
        const counts = new Map();
        for (const element of parent.children) {
          const tag = element.tagName.toLowerCase();
          const nth = (counts.get(tag) ?? 0) + 1;
          counts.set(tag, nth);
          if (
            skipped.has(element) ||
            tag === "script" ||
            tag === "style" ||
            tag === "noscript" ||
            tag === "template"
          ) {
            continue;
          }
          const id = element.getAttribute("id");
          const slot = element.getAttribute("data-slot");
          let key =
            id && !unstableId.test(id)
              ? `#${id}`
              : `${prefix}>${tag}${slot ? `[${slot}]` : ""}:${nth}`;
          const repeats = seen.get(key) ?? 0;
          seen.set(key, repeats + 1);
          if (repeats) key += `~${repeats + 1}`;
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          const visible =
            rect.width > 0 && rect.height > 0 && style.visibility !== "hidden";
          if (visible) {
            const text = ownText(element);
            records.push({
              k: key,
              s: read(style),
              b: [
                round(rect.x + scrollX),
                round(rect.y + scrollY),
                round(rect.width),
                round(rect.height),
              ],
              t: text,
              text: text.length > 0 && !text.startsWith("[placeholder]"),
              ctl: controlKind(element, style),
            });
          }
          if (style.display !== "none") walk(element, key);
        }
      };
      walk(document.body, "body");
      return records;
    },
    { fields: STYLE_FIELDS, ignore },
  );
}

/** Focus-visible styling of the first `count` tab stops. */
export async function collectFocus(page, count = 10) {
  const stops = [];
  await page.evaluate(() => {
    scrollTo(0, 0);
    document.activeElement?.blur?.();
  });
  for (let index = 0; index < count; index += 1) {
    await page.keyboard.press("Tab");
    stops.push(
      await page.evaluate(() => {
        const element = document.activeElement;
        if (!element || element === document.body) return null;
        const style = getComputedStyle(element);
        return {
          tag: element.tagName.toLowerCase(),
          text: (
            element.textContent ||
            element.getAttribute("aria-label") ||
            ""
          )
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 30),
          focusVisible: element.matches(":focus-visible"),
          outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} ${style.outlineOffset}`,
          boxShadow: style.boxShadow,
        };
      }),
    );
  }
  return stops;
}
