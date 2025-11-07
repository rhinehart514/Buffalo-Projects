#!/usr/bin/env node
/**
 * Comprehensive Design System Audit using Playwright
 * Finds all visual inconsistencies, accessibility issues, and design problems
 */

import { chromium } from "playwright";
import { mkdir, writeFile } from "fs/promises";
import { join } from "path";

const BASE_URL = "http://localhost:3000";
const OUTPUT_DIR = ".playwright-mcp/design-audit";
const REPORT_FILE = "DESIGN_ISSUES_FOUND.md";

const pages = [
  { name: "Homepage", url: "/", critical: true },
  { name: "Projects", url: "/projects", critical: true },
  { name: "Resources", url: "/resources", critical: true },
  { name: "About", url: "/about", critical: true },
  { name: "Sign In", url: "/signin", critical: true },
  { name: "Sign Up", url: "/signup", critical: false },
  { name: "Local Workspace", url: "/local", critical: true },
];

const issues = [];

function addIssue(severity, category, page, description, element = null) {
  issues.push({
    severity, // 'critical', 'high', 'medium', 'low'
    category, // 'spacing', 'color', 'typography', 'accessibility', 'responsive', 'consistency'
    page,
    description,
    element,
  });
}

async function auditPage(page, pageInfo) {
  console.log(`\n🔍 Auditing: ${pageInfo.name}`);

  try {
    await page.goto(`${BASE_URL}${pageInfo.url}`, {
      waitUntil: "networkidle",
      timeout: 30000,
    });

    await page.waitForTimeout(1000); // Let animations settle

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 1. CHECK FOR HARDCODED COLORS (should be using design tokens)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    const hardcodedColors = await page.evaluate(() => {
      const issues = [];
      const all = document.querySelectorAll("*");

      all.forEach((el) => {
        const styles = window.getComputedStyle(el);
        const classes = el.className;

        // Check for hardcoded hex colors in inline styles
        if (
          el.style.backgroundColor &&
          el.style.backgroundColor.includes("#")
        ) {
          issues.push({
            element: el.tagName,
            classes: classes,
            issue: `Inline style with hex color: ${el.style.backgroundColor}`,
          });
        }

        if (el.style.color && el.style.color.includes("#")) {
          issues.push({
            element: el.tagName,
            classes: classes,
            issue: `Inline text color with hex: ${el.style.color}`,
          });
        }
      });

      return issues;
    });

    hardcodedColors.forEach((issue) => {
      addIssue(
        "high",
        "color",
        pageInfo.name,
        `${issue.element} has ${issue.issue}`,
        issue.classes,
      );
    });

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 2. CHECK TYPOGRAPHY CONSISTENCY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    const typographyIssues = await page.evaluate(() => {
      const issues = [];
      const headings = document.querySelectorAll("h1, h2, h3, h4, h5, h6");

      headings.forEach((h) => {
        const styles = window.getComputedStyle(h);
        const fontSize = parseFloat(styles.fontSize);
        const fontWeight = styles.fontWeight;
        const lineHeight = parseFloat(styles.lineHeight);

        // Check if headings have proper font weight (should be 600-700)
        if (fontWeight < 600) {
          issues.push({
            element: h.tagName,
            text: h.textContent.substring(0, 50),
            issue: `Font weight too light: ${fontWeight} (should be 600+)`,
          });
        }

        // Check for proper line-height (should be 1.1-1.4 for headings)
        const lineHeightRatio = lineHeight / fontSize;
        if (lineHeightRatio > 1.5) {
          issues.push({
            element: h.tagName,
            text: h.textContent.substring(0, 50),
            issue: `Line height too large: ${lineHeightRatio.toFixed(2)} (should be 1.1-1.4)`,
          });
        }
      });

      return issues;
    });

    typographyIssues.forEach((issue) => {
      addIssue(
        "medium",
        "typography",
        pageInfo.name,
        `${issue.element}: ${issue.issue}`,
        issue.text,
      );
    });

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 3. CHECK SPACING INCONSISTENCIES
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    const spacingIssues = await page.evaluate(() => {
      const issues = [];
      const all = document.querySelectorAll("*");
      const EXPECTED_BASE = 8; // 8px grid system

      all.forEach((el) => {
        const styles = window.getComputedStyle(el);
        const paddingTop = parseFloat(styles.paddingTop);
        const marginTop = parseFloat(styles.marginTop);

        // Check if padding/margin follows 8px grid
        if (
          paddingTop > 0 &&
          paddingTop % EXPECTED_BASE !== 0 &&
          paddingTop < 100
        ) {
          issues.push({
            element: el.tagName,
            classes: el.className,
            issue: `Padding-top ${paddingTop}px not on 8px grid`,
          });
        }

        if (
          marginTop > 0 &&
          marginTop % EXPECTED_BASE !== 0 &&
          marginTop < 100
        ) {
          issues.push({
            element: el.tagName,
            classes: el.className,
            issue: `Margin-top ${marginTop}px not on 8px grid`,
          });
        }
      });

      return issues.slice(0, 20); // Limit to first 20 to avoid spam
    });

    spacingIssues.forEach((issue) => {
      addIssue(
        "low",
        "spacing",
        pageInfo.name,
        `${issue.element}: ${issue.issue}`,
        issue.classes,
      );
    });

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 4. CHECK ACCESSIBILITY
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    const a11yIssues = await page.evaluate(() => {
      const issues = [];

      // Check images without alt text
      const images = document.querySelectorAll("img");
      images.forEach((img) => {
        if (!img.alt || img.alt.trim() === "") {
          issues.push({
            element: "img",
            issue: `Image missing alt text: ${img.src.substring(0, 50)}`,
          });
        }
      });

      // Check buttons without accessible labels
      const buttons = document.querySelectorAll("button");
      buttons.forEach((btn) => {
        const text = btn.textContent.trim();
        const ariaLabel = btn.getAttribute("aria-label");

        if (!text && !ariaLabel) {
          issues.push({
            element: "button",
            issue: "Button has no text or aria-label",
          });
        }
      });

      // Check for proper heading hierarchy
      const headings = Array.from(
        document.querySelectorAll("h1, h2, h3, h4, h5, h6"),
      );
      const levels = headings.map((h) => parseInt(h.tagName.substring(1)));

      for (let i = 1; i < levels.length; i++) {
        if (levels[i] - levels[i - 1] > 1) {
          issues.push({
            element: `h${levels[i]}`,
            issue: `Skipped heading level (h${levels[i - 1]} → h${levels[i]})`,
          });
        }
      }

      return issues;
    });

    a11yIssues.forEach((issue) => {
      addIssue(
        issue.element === "img" ? "medium" : "high",
        "accessibility",
        pageInfo.name,
        issue.issue,
        issue.element,
      );
    });

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 5. CHECK COLOR CONTRAST (WCAG)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    const contrastIssues = await page.evaluate(() => {
      const issues = [];

      function getContrast(rgb1, rgb2) {
        const getLuminance = (rgb) => {
          const [r, g, b] = rgb.match(/\d+/g).map(Number);
          const [rs, gs, bs] = [r, g, b].map((c) => {
            c = c / 255;
            return c <= 0.03928
              ? c / 12.92
              : Math.pow((c + 0.055) / 1.055, 2.4);
          });
          return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
        };

        const l1 = getLuminance(rgb1);
        const l2 = getLuminance(rgb2);
        const lighter = Math.max(l1, l2);
        const darker = Math.min(l1, l2);
        return (lighter + 0.05) / (darker + 0.05);
      }

      // Check text elements
      const textElements = document.querySelectorAll(
        "p, span, a, li, td, th, label",
      );

      textElements.forEach((el) => {
        const styles = window.getComputedStyle(el);
        const color = styles.color;
        const bgColor = styles.backgroundColor;
        const fontSize = parseFloat(styles.fontSize);

        if (color && bgColor && bgColor !== "rgba(0, 0, 0, 0)") {
          try {
            const contrast = getContrast(color, bgColor);
            const minContrast = fontSize >= 18 ? 3 : 4.5; // WCAG AA

            if (contrast < minContrast) {
              issues.push({
                element: el.tagName,
                text: el.textContent.substring(0, 30),
                issue: `Low contrast: ${contrast.toFixed(2)}:1 (need ${minContrast}:1)`,
              });
            }
          } catch (e) {
            // Skip contrast calculation errors
          }
        }
      });

      return issues.slice(0, 10); // Limit output
    });

    contrastIssues.forEach((issue) => {
      addIssue(
        "high",
        "accessibility",
        pageInfo.name,
        `${issue.element} "${issue.text}": ${issue.issue}`,
      );
    });

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 6. CHECK RESPONSIVE DESIGN (Mobile)
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    await page.setViewportSize({ width: 375, height: 812 }); // iPhone X
    await page.waitForTimeout(500);

    const mobileIssues = await page.evaluate(() => {
      const issues = [];

      // Check for horizontal scroll
      if (document.documentElement.scrollWidth > window.innerWidth) {
        issues.push({
          issue: `Horizontal scroll detected (${document.documentElement.scrollWidth}px > ${window.innerWidth}px)`,
        });
      }

      // Check for text that's too small
      const textElements = document.querySelectorAll("p, span, a, li, button");
      textElements.forEach((el) => {
        const fontSize = parseFloat(window.getComputedStyle(el).fontSize);
        if (fontSize < 14 && el.textContent.trim()) {
          issues.push({
            element: el.tagName,
            issue: `Text too small on mobile: ${fontSize}px (minimum 14px)`,
          });
        }
      });

      // Check for touch targets that are too small
      const interactive = document.querySelectorAll("button, a, input, select");
      interactive.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const minSize = 44; // Apple HIG minimum

        if (rect.width > 0 && rect.height > 0) {
          if (rect.width < minSize || rect.height < minSize) {
            issues.push({
              element: el.tagName,
              issue: `Touch target too small: ${Math.floor(rect.width)}×${Math.floor(rect.height)}px (need 44×44px)`,
            });
          }
        }
      });

      return issues.slice(0, 15);
    });

    mobileIssues.forEach((issue) => {
      addIssue(
        "medium",
        "responsive",
        pageInfo.name,
        issue.element ? `${issue.element}: ${issue.issue}` : issue.issue,
      );
    });

    // Reset viewport
    await page.setViewportSize({ width: 1440, height: 900 });

    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    // 7. TAKE SCREENSHOT
    // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    const screenshotPath = join(
      OUTPUT_DIR,
      `${pageInfo.name.toLowerCase().replace(/\s+/g, "-")}.png`,
    );
    await page.screenshot({ path: screenshotPath, fullPage: true });

    console.log(
      `   ✅ Audited (${hardcodedColors.length + typographyIssues.length + a11yIssues.length + contrastIssues.length + mobileIssues.length} issues found)`,
    );
  } catch (error) {
    console.log(`   ❌ Error: ${error.message}`);
    addIssue(
      "critical",
      "page-load",
      pageInfo.name,
      `Failed to load: ${error.message}`,
    );
  }
}

async function generateReport() {
  // Group issues by severity and category
  const bySeverity = {
    critical: issues.filter((i) => i.severity === "critical"),
    high: issues.filter((i) => i.severity === "high"),
    medium: issues.filter((i) => i.severity === "medium"),
    low: issues.filter((i) => i.severity === "low"),
  };

  const byCategory = {};
  issues.forEach((issue) => {
    if (!byCategory[issue.category]) byCategory[issue.category] = [];
    byCategory[issue.category].push(issue);
  });

  let report = `# Design System Audit - Issues Found\n\n`;
  report += `**Date**: ${new Date().toISOString().split("T")[0]}\n`;
  report += `**Total Issues**: ${issues.length}\n`;
  report += `**Pages Audited**: ${pages.length}\n\n`;

  report += `## Summary by Severity\n\n`;
  report += `| Severity | Count |\n`;
  report += `|----------|-------|\n`;
  report += `| 🔴 Critical | ${bySeverity.critical.length} |\n`;
  report += `| 🟠 High | ${bySeverity.high.length} |\n`;
  report += `| 🟡 Medium | ${bySeverity.medium.length} |\n`;
  report += `| 🟢 Low | ${bySeverity.low.length} |\n\n`;

  report += `## Summary by Category\n\n`;
  report += `| Category | Count |\n`;
  report += `|----------|-------|\n`;
  Object.keys(byCategory)
    .sort()
    .forEach((cat) => {
      report += `| ${cat} | ${byCategory[cat].length} |\n`;
    });
  report += `\n`;

  // Critical issues first
  if (bySeverity.critical.length > 0) {
    report += `## 🔴 Critical Issues\n\n`;
    bySeverity.critical.forEach((issue) => {
      report += `- **[${issue.page}]** ${issue.description}\n`;
      if (issue.element) report += `  - Element: \`${issue.element}\`\n`;
    });
    report += `\n`;
  }

  // High priority issues
  if (bySeverity.high.length > 0) {
    report += `## 🟠 High Priority Issues\n\n`;
    bySeverity.high.forEach((issue) => {
      report += `- **[${issue.page}]** [${issue.category}] ${issue.description}\n`;
      if (issue.element) report += `  - Element: \`${issue.element}\`\n`;
    });
    report += `\n`;
  }

  // Medium priority issues
  if (bySeverity.medium.length > 0) {
    report += `## 🟡 Medium Priority Issues\n\n`;
    const grouped = {};
    bySeverity.medium.forEach((issue) => {
      const key = `${issue.category}`;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(issue);
    });

    Object.keys(grouped).forEach((category) => {
      report += `### ${category}\n\n`;
      grouped[category].slice(0, 10).forEach((issue) => {
        report += `- **[${issue.page}]** ${issue.description}\n`;
      });
      if (grouped[category].length > 10) {
        report += `\n*... and ${grouped[category].length - 10} more ${category} issues*\n`;
      }
      report += `\n`;
    });
  }

  // Low priority (summarized)
  if (bySeverity.low.length > 0) {
    report += `## 🟢 Low Priority Issues\n\n`;
    report += `Found ${bySeverity.low.length} low-priority issues (mostly spacing inconsistencies).\n`;
    report += `See detailed breakdown by category above.\n\n`;
  }

  report += `---\n\n`;
  report += `**Next Steps**:\n`;
  report += `1. Fix all critical issues immediately\n`;
  report += `2. Address high-priority accessibility and color issues\n`;
  report += `3. Review medium-priority items for quick wins\n`;
  report += `4. Plan sprint for low-priority cleanup\n`;

  await writeFile(REPORT_FILE, report, "utf-8");
  console.log(`\n📝 Report saved to: ${REPORT_FILE}`);
}

async function main() {
  console.log("🔍 Comprehensive Design System Audit Starting...\n");

  await mkdir(OUTPUT_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  for (const pageInfo of pages) {
    await auditPage(page, pageInfo);
  }

  await browser.close();

  await generateReport();

  console.log(`\n✨ Audit Complete!`);
  console.log(`📊 Found ${issues.length} total issues`);
  console.log(`📁 Screenshots: ${OUTPUT_DIR}`);
  console.log(`📝 Report: ${REPORT_FILE}\n`);
}

main().catch(console.error);
