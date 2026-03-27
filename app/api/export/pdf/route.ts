import { NextResponse } from "next/server";

import {
  getBuilderByHandle,
  getBuilderProjects,
  getMilestones,
  getVouchesForBuilder,
} from "@/services/acceleratorService";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const handle = searchParams.get("handle");

  if (!handle) {
    return NextResponse.json(
      { error: "Missing handle parameter" },
      { status: 400 },
    );
  }

  try {
    const builder = await getBuilderByHandle(handle);
    if (!builder) {
      return NextResponse.json({ error: "Builder not found" }, { status: 404 });
    }

    // Only allow export for public builders
    const privacy =
      builder.privacy ?? (builder.profilePublic ? "public" : "private");
    if (privacy === "private") {
      return NextResponse.json(
        { error: "This builder's page is private" },
        { status: 403 },
      );
    }

    // Fetch all data in parallel
    const [milestones, vouches, projects] = await Promise.all([
      getMilestones(builder.uid),
      getVouchesForBuilder(builder.uid),
      getBuilderProjects(builder.uid),
    ]);

    // Sort milestones descending by week, take last 6
    const recentMilestones = [...milestones]
      .sort((a, b) => b.week - a.week)
      .slice(0, 6);

    // Build sections
    const name = escapeHtml(builder.name);
    const oneLiner = builder.oneLiner ? escapeHtml(builder.oneLiner) : "";
    const tags = builder.tags.map(escapeHtml).join(", ");
    const pageUrl = `buffaloprojects.com/b/${encodeURIComponent(handle)}`;

    // Activity status
    let activityLine = "";
    if (builder.cohort) {
      activityLine = `Cohort: ${escapeHtml(builder.cohort)}`;
    }
    if (builder.lastActiveAt) {
      const lastActive =
        builder.lastActiveAt instanceof Date
          ? builder.lastActiveAt
          : new Date(builder.lastActiveAt as unknown as string);
      const daysAgo = Math.floor(
        (Date.now() - lastActive.getTime()) / (1000 * 60 * 60 * 24),
      );
      const activeStr =
        daysAgo === 0
          ? "Active today"
          : daysAgo === 1
            ? "Active 1 day ago"
            : `Active ${daysAgo} days ago`;
      activityLine = activityLine
        ? `${activityLine} · ${activeStr}`
        : activeStr;
    }

    // Projects section — exclude encrypted and private projects
    const exportableProjects = projects.filter(
      (p) => p.privacy === "public" || p.privacy === "link",
    );
    let projectsHtml = "";
    if (exportableProjects.length > 0) {
      const items = exportableProjects
        .map((p) => {
          let html = `<div class="project">
            <h3>${escapeHtml(p.title)}</h3>`;
          if (p.description) {
            html += `<p>${escapeHtml(p.description)}</p>`;
          }
          if (p.projectUrl) {
            html += `<p class="link">${escapeHtml(p.projectUrl)}</p>`;
          }
          if (p.metricLabel && p.metricValue) {
            html += `<p class="metric"><strong>${escapeHtml(p.metricLabel)}:</strong> ${escapeHtml(p.metricValue)}</p>`;
          }
          html += `</div>`;
          return html;
        })
        .join("\n");
      projectsHtml = `
        <div class="section">
          <h2>Projects</h2>
          ${items}
        </div>`;
    }

    // Journey section (milestones)
    let journeyHtml = "";
    if (recentMilestones.length > 0) {
      const items = recentMilestones
        .map((m) => {
          let html = `<div class="milestone">
            <p><strong>Shipped:</strong> ${escapeHtml(m.shipped)}</p>
            <p><strong>Learned:</strong> ${escapeHtml(m.learned)}</p>`;
          if (m.next) {
            html += `<p><strong>Next:</strong> ${escapeHtml(m.next)}</p>`;
          }
          html += `</div>`;
          return html;
        })
        .join("\n");
      journeyHtml = `
        <div class="section">
          <h2>Journey</h2>
          ${items}
        </div>`;
    }

    // Endorsements section
    let endorsementsHtml = "";
    if (vouches.length > 0) {
      const items = vouches
        .map((v) => {
          const author = v.authorName ? escapeHtml(v.authorName) : "Anonymous";
          const role = v.authorRole ? `, ${escapeHtml(v.authorRole)}` : "";
          const text = v.text ? escapeHtml(v.text) : "";
          return `<div class="vouch">
            <blockquote>"${text}"</blockquote>
            <p class="vouch-author">— ${author}${role}</p>
          </div>`;
        })
        .join("\n");
      endorsementsHtml = `
        <div class="section">
          <h2>Endorsements</h2>
          ${items}
        </div>`;
    }

    // GitHub section
    let githubHtml = "";
    if (builder.githubStats) {
      const stats = builder.githubStats;
      const totalCommits = stats.commitActivity
        ? stats.commitActivity.reduce((a, b) => a + b, 0)
        : 0;

      // Top languages by bytes
      const topLangs = Object.entries(stats.languages || {})
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([lang]) => lang)
        .join(", ");

      githubHtml = `
        <div class="section">
          <h2>GitHub</h2>
          <p>${totalCommits.toLocaleString()} commits · ${stats.repoCount || 0} repos · ${stats.totalStars || 0} stars</p>
          ${topLangs ? `<p><strong>Top languages:</strong> ${escapeHtml(topLangs)}</p>` : ""}
        </div>`;
    }

    // Links section
    const links: string[] = [];
    if (builder.socialLinks?.twitter) {
      links.push(builder.socialLinks.twitter);
    }
    if (builder.socialLinks?.linkedin) {
      links.push(builder.socialLinks.linkedin);
    }
    if (builder.socialLinks?.github) {
      links.push(builder.socialLinks.github);
    }
    if (builder.socialLinks?.website) {
      links.push(builder.socialLinks.website);
    }
    // Add project URLs (only exportable projects)
    for (const p of exportableProjects) {
      if (p.projectUrl) {
        links.push(p.projectUrl);
      }
      if (p.githubRepoUrl) {
        links.push(p.githubRepoUrl);
      }
    }

    let linksHtml = "";
    if (links.length > 0) {
      const items = links.map((l) => `<li>${escapeHtml(l)}</li>`).join("\n");
      linksHtml = `
        <div class="section">
          <h2>Links</h2>
          <ul>${items}</ul>
        </div>`;
    }

    // Builder-level metric (legacy)
    let metricHtml = "";
    if (
      builder.metricLabel &&
      builder.metricValue &&
      exportableProjects.length === 0
    ) {
      metricHtml = `<p class="metric"><strong>${escapeHtml(builder.metricLabel)}:</strong> ${escapeHtml(builder.metricValue)}</p>`;
    }

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${name} — Project Page — Buffalo Projects</title>
  <style>
    @page {
      margin: 0.75in;
      size: letter;
    }

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #111;
      background: #fff;
      font-size: 11pt;
      line-height: 1.5;
      max-width: 7in;
      margin: 0 auto;
      padding: 0.75in;
    }

    @media print {
      body {
        padding: 0;
        max-width: none;
      }
    }

    h1 {
      font-size: 20pt;
      font-weight: 700;
      margin-bottom: 2pt;
      letter-spacing: -0.02em;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 16pt;
      border-bottom: 1px solid #ddd;
      padding-bottom: 12pt;
    }

    .header-left {
      flex: 1;
    }

    .qr-area {
      text-align: right;
      font-size: 8pt;
      color: #666;
      max-width: 2in;
      margin-left: 16pt;
    }

    .one-liner {
      font-size: 11pt;
      color: #444;
      margin-bottom: 4pt;
    }

    .tags {
      font-size: 9pt;
      color: #666;
      margin-bottom: 4pt;
    }

    .activity {
      font-size: 9pt;
      color: #888;
    }

    .section {
      margin-top: 16pt;
    }

    .section h2 {
      font-size: 10pt;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #888;
      border-bottom: 1px solid #eee;
      padding-bottom: 4pt;
      margin-bottom: 8pt;
    }

    .project, .milestone, .vouch {
      margin-bottom: 10pt;
    }

    .project h3 {
      font-size: 11pt;
      font-weight: 600;
      margin-bottom: 2pt;
    }

    .project p, .milestone p {
      font-size: 10pt;
      color: #333;
      margin-bottom: 2pt;
    }

    .link {
      color: #555;
      font-size: 9pt;
    }

    .metric {
      font-size: 10pt;
    }

    blockquote {
      font-style: italic;
      color: #333;
      font-size: 10pt;
      margin-bottom: 2pt;
    }

    .vouch-author {
      font-size: 9pt;
      color: #666;
    }

    ul {
      list-style: none;
      padding: 0;
    }

    ul li {
      font-size: 9pt;
      color: #555;
      margin-bottom: 2pt;
    }

    .footer {
      margin-top: 24pt;
      padding-top: 8pt;
      border-top: 1px solid #ddd;
      font-size: 9pt;
      color: #888;
      text-align: center;
    }

    .footer a {
      color: #555;
      text-decoration: none;
    }

    @media print {
      .section {
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <h1>${name}</h1>
      ${oneLiner ? `<p class="one-liner">${oneLiner}</p>` : ""}
      ${tags ? `<p class="tags">${tags}</p>` : ""}
      ${activityLine ? `<p class="activity">${activityLine}</p>` : ""}
      ${metricHtml}
    </div>
    <div class="qr-area">
      Scan to view full page:<br>
      ${pageUrl}
    </div>
  </div>

  ${projectsHtml}
  ${journeyHtml}
  ${endorsementsHtml}
  ${githubHtml}
  ${linksHtml}

  <div class="footer">
    <p>See the full project page: <a href="https://${pageUrl}">${pageUrl}</a></p>
    <p>Built with Buffalo Projects</p>
  </div>
</body>
</html>`;

    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
      },
    });
  } catch (err) {
    console.error("PDF export error:", err);
    return NextResponse.json(
      { error: "Failed to generate export" },
      { status: 500 },
    );
  }
}
