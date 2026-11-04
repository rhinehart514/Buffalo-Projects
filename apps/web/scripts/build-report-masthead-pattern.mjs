#!/usr/bin/env node

// Writes the icon wallpaper behind the jobs report masthead, matching the
// "BG · Icon wallpaper" layer in output/jobs-report/jobs-report-oct-2026.pen:
// white phosphor icons and the rocket mark on a 132 x 118 grid, odd rows
// shifted half a column, every second and third icon tilted 14 degrees.
// The tile is ten columns by ten rows, so it repeats without a seam in spacing.

import { writeFileSync } from "fs";
import { join } from "path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  BriefcaseIcon,
  CalendarBlankIcon,
  ChartLineUpIcon,
  CodeIcon,
  LightbulbIcon,
  MapPinIcon,
  StorefrontIcon,
  UsersThreeIcon,
  WrenchIcon,
} from "@phosphor-icons/react/dist/ssr";

const ROCKET =
  "M398 276c-21 20-40 44-39 64 1 29 35 49 83 61l-17 38c-33 8-55 25-70 50l-24 49 80-21-3 19 80 47 19-14 28 77 34-130 20-33c31 18 61 35 90 31 25-4 35-29 31-68-13 22-23 33-38 31-18-3-37-25-56-47 10-39 19-80 20-121 2-34-4-58-20-58-36 1-90 31-144 100l-52-12c-36-8-37-34-22-63z m157 58a38 38 0 1 0 0 76 38 38 0 1 0 0-76z m-155 232c-18 20-28 49-33 85 19-13 34-36 47-70-4-5-9-10-14-15z m28 16c-17 21-26 49-30 82 19-16 33-42 43-76-4-2-8-4-13-6z m30 4c-12 22-18 51-16 82 17-18 28-48 31-77-5-1-10-3-15-5z";

const phosphor = (Icon) =>
  `<g transform="scale(0.09375)">${renderToStaticMarkup(
    createElement(Icon, { weight: "regular" }),
  ).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g>`;

const icons = [
  phosphor(UsersThreeIcon),
  phosphor(WrenchIcon),
  phosphor(BriefcaseIcon),
  phosphor(CodeIcon),
  phosphor(LightbulbIcon),
  phosphor(MapPinIcon),
  phosphor(StorefrontIcon),
  phosphor(CalendarBlankIcon),
  phosphor(ChartLineUpIcon),
  `<path fill-rule="evenodd" transform="scale(${24 / 420} ${26 / 450}) translate(-320 -230)" d="${ROCKET}"/>`,
];

const COLUMNS = 10;
const ROWS = 10;
const STEP_X = 132;
const STEP_Y = 118;
const TILTS = [0, -14, 14];

const uses = [];
for (let row = 0; row < ROWS; row++) {
  for (let column = 0; column < COLUMNS; column++) {
    const x = 24 + column * STEP_X + (row % 2) * (STEP_X / 2);
    const y = 24 + row * STEP_Y;
    const tilt = TILTS[(2 * row + column) % 3];
    const rotate = tilt ? ` rotate(${tilt})` : "";
    uses.push(
      `<use href="#i${(row + column) % 10}" transform="translate(${x} ${y})${rotate}"/>`,
    );
  }
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${COLUMNS * STEP_X}" height="${ROWS * STEP_Y}" fill="#fff" fill-opacity="0.1"><defs>${icons
  .map((icon, index) => `<g id="i${index}">${icon}</g>`)
  .join("")}</defs>${uses.join("")}</svg>\n`;

const out = join(process.cwd(), "public/reports/masthead-icons.svg");
writeFileSync(out, svg);
console.log(`wrote ${out} (${svg.length} bytes)`);
