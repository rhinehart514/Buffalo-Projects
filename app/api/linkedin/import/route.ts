import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder, updateBuilder } from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import type { LinkedInProfile } from "@/types/accelerator";

// ── CSV parser ──────────────────────────────────────────────────────
// LinkedIn CSVs are simple: header row + data rows, comma-separated.
// Values may be quoted with double-quotes when they contain commas.

function parseCSV(raw: string): Record<string, string>[] {
  const lines = raw.trim().split("\n");
  if (lines.length < 2) {
    return [];
  }

  const headers = parseLine(lines[0]!);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseLine(lines[i]!);
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]!] = values[j] ?? "";
    }
    rows.push(row);
  }
  return rows;
}

function parseLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++; // skip escaped quote
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        result.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
  }
  result.push(current.trim());
  return result;
}

// ── Route handler ───────────────────────────────────────────────────

interface ImportBody {
  positions?: string;
  skills?: string;
  education?: string;
  recommendations?: string;
  profile?: string;
}

/**
 * POST /api/linkedin/import
 * Receives parsed LinkedIn CSV data as JSON (client extracts the zip).
 * Body: { positions, skills, education, recommendations, profile } — each a raw CSV string.
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json(
      { error: "Builder profile not found" },
      { status: 404 },
    );
  }

  let body: ImportBody;
  try {
    body = (await request.json()) as ImportBody;
  } catch (_err) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // ── Parse each CSV section ──────────────────────────────────────

  // Profile
  const profileRows = body.profile ? parseCSV(body.profile) : [];
  const profileRow = profileRows[0];
  const headline =
    profileRow?.["Headline"] ?? profileRow?.["Summary"] ?? undefined;

  // Determine LinkedIn URL from existing socialLinks or Profile.csv websites
  let profileUrl = builder.socialLinks?.linkedin ?? "";
  const websitesField = profileRow?.["Websites"] ?? "";
  if (!profileUrl && websitesField) {
    // Websites field may contain multiple URLs; find the LinkedIn one
    const urls = websitesField.split(",").map((u) => u.trim());
    const linkedinUrl = urls.find((u) => u.includes("linkedin.com"));
    if (linkedinUrl) {
      profileUrl = linkedinUrl;
    }
  }

  // Extract vanity handle from URL
  let vanityHandle = "";
  const handleMatch = profileUrl.match(/linkedin\.com\/in\/([^/?#]+)/);
  if (handleMatch) {
    vanityHandle = handleMatch[1]!;
  }

  // Positions
  const positionRows = body.positions ? parseCSV(body.positions) : [];
  const positions = positionRows.map((row) => ({
    title: row["Title"] ?? "",
    company: row["Company Name"] ?? "",
    startDate: row["Started On"] ?? undefined,
    endDate: row["Finished On"] ?? undefined,
    description: row["Description"] ?? undefined,
  }));

  // Skills
  const skillRows = body.skills ? parseCSV(body.skills) : [];
  const skills = skillRows
    .map((row) => row["Skill Name"] ?? row["Name"] ?? "")
    .filter(Boolean);

  // Education
  const educationRows = body.education ? parseCSV(body.education) : [];
  const education = educationRows.map((row) => ({
    school: row["School Name"] ?? "",
    degree: row["Degree Name"] ?? undefined,
    field: row["Notes"] ?? undefined,
    startDate: row["Start Date"] ?? undefined,
    endDate: row["End Date"] ?? undefined,
  }));

  // Recommendations
  const recRows = body.recommendations ? parseCSV(body.recommendations) : [];
  const recommendations = recRows.map((row) => ({
    recommenderName: row["From"] ?? "",
    text: row["Body"] ?? "",
    relationship: row["Status"] ?? undefined,
  }));

  // ── Build LinkedInProfile ─────────────────────────────────────────

  const linkedinProfile: LinkedInProfile = {
    vanityHandle,
    profileUrl,
    importedData: {
      headline,
      positions,
      skills,
      education,
      recommendations,
      importedAt: new Date().toISOString(),
    },
    syncedAt: new Date().toISOString(),
  };

  // ── Update builder ────────────────────────────────────────────────

  const updates: Record<string, unknown> = {
    linkedinProfile,
  };

  // If builder doesn't have a LinkedIn social link yet, set it
  if (!builder.socialLinks?.linkedin && profileUrl) {
    updates["socialLinks"] = {
      ...builder.socialLinks,
      linkedin: profileUrl,
    };
  }

  await updateBuilder(decoded.uid, updates);

  // ── Create work entries for positions ─────────────────────────────

  const batch = adminDb.batch();
  for (const pos of positions) {
    if (!pos.title && !pos.company) {
      continue;
    }

    const entryRef = adminDb
      .collection("builders")
      .doc(decoded.uid)
      .collection("workEntries")
      .doc();

    batch.set(entryRef, {
      builderId: decoded.uid,
      source: "linkedin_import",
      linkedinData: { importSource: "zip" },
      title: pos.title ? `${pos.title} at ${pos.company}` : pos.company,
      visibility: "public",
      dateKey: pos.startDate ?? new Date().toISOString().slice(0, 10),
      occurredAt: pos.startDate ? new Date(pos.startDate) : new Date(),
      createdAt: new Date(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    console.error("Failed to create work entries from LinkedIn import:", err);
    // Non-fatal — profile was still saved
  }

  return NextResponse.json({ ok: true, profile: linkedinProfile });
}
