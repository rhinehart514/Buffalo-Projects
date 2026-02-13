// Marketing carousel generator for Buffalo Projects
// Run: npx tsx scripts/generate-marketing.tsx

import { createCanvas, registerFont } from "canvas";
import * as fs from "fs";
import * as path from "path";

const WIDTH = 1080;
const HEIGHT = 1080;
const BG = "#000000";
const BLUE = "#3B82F6";
const WHITE = "#FFFFFF";
const GRAY = "rgba(255,255,255,0.4)";
const DARK_GRAY = "rgba(255,255,255,0.15)";

function createSlide(index: number) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext("2d");

  // Background
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle grid
  ctx.strokeStyle = "rgba(255,255,255,0.03)";
  ctx.lineWidth = 1;
  for (let x = 0; x < WIDTH; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < HEIGHT; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }

  // Slide number
  ctx.fillStyle = DARK_GRAY;
  ctx.font = "bold 16px monospace";
  ctx.textAlign = "right";
  ctx.fillText(`${index}/5`, WIDTH - 60, 60);

  // Blue accent line top
  ctx.fillStyle = BLUE;
  ctx.fillRect(0, 0, WIDTH, 3);

  return { canvas, ctx };
}

function wrapText(ctx: any, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(" ");
  let line = "";
  let currentY = y;

  for (const word of words) {
    const testLine = line + word + " ";
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line !== "") {
      ctx.fillText(line.trim(), x, currentY);
      line = word + " ";
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, currentY);
  return currentY;
}

// Slide 1: Hook
function slide1() {
  const { canvas, ctx } = createSlide(1);

  // Logo
  ctx.fillStyle = GRAY;
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "left";
  ctx.fillText("BUFFALO PROJECTS", 60, 80);

  // Main text
  ctx.textAlign = "left";
  ctx.fillStyle = WHITE;
  ctx.font = "bold 72px sans-serif";
  wrapText(ctx, "Everyone can build now.", 60, 340, 900, 85);

  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.font = "bold 72px sans-serif";
  wrapText(ctx, "Nobody knows how to distribute.", 60, 510, 900, 85);

  // Sub
  ctx.fillStyle = BLUE;
  ctx.font = "16px monospace";
  ctx.fillText("FREE 10-WEEK ACCELERATOR", 60, 780);

  ctx.fillStyle = GRAY;
  ctx.font = "16px monospace";
  ctx.fillText("Buffalo, NY · Spring 2026", 60, 810);

  // CTA
  ctx.fillStyle = BLUE;
  ctx.beginPath();
  ctx.roundRect(60, 870, 280, 56, 28);
  ctx.fill();
  ctx.fillStyle = WHITE;
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Apply by March 15 →", 200, 904);

  return canvas;
}

// Slide 2: The Problem
function slide2() {
  const { canvas, ctx } = createSlide(2);

  ctx.textAlign = "left";

  // Label
  ctx.fillStyle = BLUE;
  ctx.font = "bold 14px monospace";
  ctx.fillText("THE PROBLEM", 60, 120);

  // Big stat
  ctx.fillStyle = WHITE;
  ctx.font = "bold 180px sans-serif";
  ctx.fillText("67%", 60, 380);

  ctx.fillStyle = GRAY;
  ctx.font = "28px sans-serif";
  wrapText(ctx, "fewer entry-level tech jobs since 2022.", 60, 430, 800, 36);

  // Second stat
  ctx.fillStyle = WHITE;
  ctx.font = "bold 100px sans-serif";
  ctx.fillText("4+ hrs", 60, 600);

  ctx.fillStyle = GRAY;
  ctx.font = "28px sans-serif";
  wrapText(ctx, "daily on social — but 55% of Gen Z take detoxes because it feels hollow.", 60, 650, 800, 36);

  // Bottom line
  ctx.fillStyle = WHITE;
  ctx.font = "bold 28px sans-serif";
  wrapText(ctx, "The new credential is proof you can build and distribute.", 60, 850, 900, 36);

  return canvas;
}

// Slide 3: The Program
function slide3() {
  const { canvas, ctx } = createSlide(3);

  ctx.textAlign = "left";

  // Label
  ctx.fillStyle = BLUE;
  ctx.font = "bold 14px monospace";
  ctx.fillText("THE PROGRAM", 60, 120);

  // Title
  ctx.fillStyle = WHITE;
  ctx.font = "bold 52px sans-serif";
  wrapText(ctx, "Build in 2 weeks. Distribute for 8.", 60, 220, 900, 62);

  // Timeline items
  const items = [
    { time: "Weeks 1-3", label: "Problem + Build", highlight: false },
    { time: "Week 4", label: "First Users", highlight: false },
    { time: "Week 5", label: "Find Your Lane", highlight: true },
    { time: "Weeks 6-7", label: "Distribute", highlight: true },
    { time: "Week 8", label: "Launch", highlight: true },
    { time: "Weeks 9-10", label: "Demo Day", highlight: false },
  ];

  let y = 380;
  for (const item of items) {
    // Line
    ctx.fillStyle = item.highlight ? BLUE : "rgba(255,255,255,0.1)";
    ctx.fillRect(60, y, 3, 60);

    // Time
    ctx.fillStyle = item.highlight ? BLUE : DARK_GRAY;
    ctx.font = "12px monospace";
    ctx.fillText(item.time.toUpperCase(), 80, y + 20);

    // Label
    ctx.fillStyle = item.highlight ? WHITE : GRAY;
    ctx.font = item.highlight ? "bold 24px sans-serif" : "24px sans-serif";
    ctx.fillText(item.label, 80, y + 48);

    y += 80;
  }

  // Emphasis
  ctx.fillStyle = BLUE;
  ctx.font = "bold 14px monospace";
  ctx.fillText("↑ THIS IS THE CURRICULUM", 80, y + 10);

  return canvas;
}

// Slide 4: What You Get
function slide4() {
  const { canvas, ctx } = createSlide(4);

  ctx.textAlign = "left";

  // Label
  ctx.fillStyle = BLUE;
  ctx.font = "bold 14px monospace";
  ctx.fillText("WHAT YOU GET", 60, 120);

  // Title
  ctx.fillStyle = WHITE;
  ctx.font = "bold 48px sans-serif";
  wrapText(ctx, "Software that replaces an ops team.", 60, 220, 900, 58);

  // Features as a list
  const features = [
    { icon: "→", title: "AI Target List Builder", desc: "50 specific people to reach, generated from your project" },
    { icon: "→", title: "Message Crafter", desc: "Personalized outreach for each target. Not templates." },
    { icon: "→", title: "Distribution Tracker", desc: "Funnel metrics: identified → contacted → responded → converted" },
    { icon: "→", title: "Content Repurposer", desc: "One post → 5 platforms. Twitter, LinkedIn, Reddit, email." },
    { icon: "→", title: "Stage Progression", desc: "Quests, pod accountability, pod lead reviews." },
    { icon: "→", title: "Public Builder Profile", desc: "Shareable proof of everything you shipped." },
  ];

  let y = 360;
  for (const f of features) {
    ctx.fillStyle = BLUE;
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(f.icon, 60, y);

    ctx.fillStyle = WHITE;
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(f.title, 90, y);

    ctx.fillStyle = GRAY;
    ctx.font = "15px sans-serif";
    ctx.fillText(f.desc, 90, y + 24);

    y += 70;
  }

  // Bottom
  ctx.fillStyle = DARK_GRAY;
  ctx.font = "16px sans-serif";
  wrapText(ctx, "Not Discord + Notion. Real software built for builders.", 60, 820, 900, 24);

  ctx.fillStyle = WHITE;
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("Open source. Fork it for your city.", 60, 870);

  return canvas;
}

// Slide 5: CTA
function slide5() {
  const { canvas, ctx } = createSlide(5);

  // Center everything
  ctx.textAlign = "center";

  // Big text
  ctx.fillStyle = WHITE;
  ctx.font = "bold 64px sans-serif";
  ctx.fillText("Stop planning.", WIDTH / 2, 340);

  ctx.fillStyle = BLUE;
  ctx.font = "bold 64px sans-serif";
  ctx.fillText("Start building.", WIDTH / 2, 420);

  // Details
  ctx.fillStyle = GRAY;
  ctx.font = "22px sans-serif";
  ctx.fillText("20 spots · Free · 10 weeks", WIDTH / 2, 520);
  ctx.fillText("March 22 – June 2026", WIDTH / 2, 556);

  // CTA button
  ctx.fillStyle = BLUE;
  ctx.beginPath();
  ctx.roundRect(WIDTH / 2 - 160, 620, 320, 60, 30);
  ctx.fill();
  ctx.fillStyle = WHITE;
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("Apply by March 15 →", WIDTH / 2, 657);

  // URL
  ctx.fillStyle = DARK_GRAY;
  ctx.font = "18px monospace";
  ctx.fillText("buffaloprojects.com", WIDTH / 2, 740);

  // Bottom logos / credibility
  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.font = "13px monospace";
  ctx.fillText("43North · Panasci · UB CoLab · Buffalo Angels", WIDTH / 2, 920);

  ctx.fillStyle = DARK_GRAY;
  ctx.font = "12px monospace";
  ctx.fillText("BUFFALO PROJECTS © 2026", WIDTH / 2, 960);

  return canvas;
}

// Generate all slides
async function main() {
  const outDir = path.join(process.cwd(), "public", "marketing");
  fs.mkdirSync(outDir, { recursive: true });

  const slides = [slide1, slide2, slide3, slide4, slide5];

  for (let i = 0; i < slides.length; i++) {
    const canvas = slides[i]();
    const buffer = canvas.toBuffer("image/png");
    const filePath = path.join(outDir, `slide-${i + 1}.png`);
    fs.writeFileSync(filePath, buffer);
    console.log(`✓ ${filePath}`);
  }

  console.log(`\nDone! ${slides.length} slides generated in ${outDir}`);
}

main().catch(console.error);
