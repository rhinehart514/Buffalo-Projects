import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { sanitizeEvidenceUrls } from "@/lib/evidenceBindings";
import { getBuilderProjects } from "@/services/domainService";
import { createProject } from "@/services/projectService";
import { logger } from "@/utils/logger";
import { createSlug, withRandomSuffix } from "@/utils/slugGenerator";

export async function GET(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // The authenticated workspace includes Projects the caller co-owns, not
    // only Projects stored under their own Builder document. Public page
    // presence remains a separate projection concern.
    const projects = await getBuilderProjects(decoded.uid);
    return NextResponse.json({ projects });
  } catch (err) {
    logger.error("Error fetching projects:", err);
    return NextResponse.json(
      { error: "Failed to fetch projects" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  // Owner-scoped: a session is the builder in the web app; an API key is the
  // CLI/MCP acting on the builder's behalf (e.g. `buffalo scan`). Either may
  // create projects for their own account.
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      title?: string;
      description?: string;
      privacy?: string;
      slug?: string;
      stage?: string;
      builderRole?: string;
      category?: string;
      primarySkills?: string[];
      proofStatements?: string[];
      currentAsk?: string;
      projectUrl?: string;
      githubRepoUrl?: string;
      coverImageUrl?: string;
      openRoles?: string[];
      evidenceBindings?: {
        customUrls?: string[];
      };
      // Synthesis-session curation placement + intra-tier rank: the join flow
      // writes these so the calm-register record renders featured/foreground/
      // quiet straight from create (no follow-up PUT).
      curation?: string;
      order?: number;
    };

    if (!body.title?.trim()) {
      return NextResponse.json({ error: "title is required" }, { status: 400 });
    }

    if (body.title.length > 500) {
      return NextResponse.json(
        { error: "title must be under 500 characters" },
        { status: 400 },
      );
    }

    if (body.description && body.description.length > 2000) {
      return NextResponse.json(
        { error: "description must be under 2000 characters" },
        { status: 400 },
      );
    }

    const validPrivacy = ["private", "link", "public", "encrypted"];
    const privacy =
      body.privacy && validPrivacy.includes(body.privacy)
        ? (body.privacy as "private" | "link" | "public" | "encrypted")
        : "private";

    // Validate openRoles if provided
    const validRoles = ["lead", "developer", "designer", "business", "other"];
    const openRoles = body.openRoles?.filter((r) => validRoles.includes(r));
    const proofStatements = Array.isArray(body.proofStatements)
      ? body.proofStatements
          .filter(
            (statement): statement is string => typeof statement === "string",
          )
          .map((statement) => statement.trim().slice(0, 240))
          .filter(Boolean)
          .slice(0, 4)
      : [];
    const customUrls = sanitizeEvidenceUrls(
      body.evidenceBindings?.customUrls,
      10,
    );
    const validCuration = ["featured", "foreground", "quiet"];
    const curation =
      body.curation && validCuration.includes(body.curation)
        ? (body.curation as "featured" | "foreground" | "quiet")
        : undefined;
    const order =
      typeof body.order === "number" && body.order >= 0
        ? body.order
        : undefined;
    const project = await createProject(decoded.uid, {
      title: body.title.trim(),
      description: body.description?.trim(),
      slug: withRandomSuffix(createSlug(body.slug || body.title)),
      stage: body.stage as never,
      builderRole: body.builderRole,
      category: body.category as never,
      primarySkills: Array.isArray(body.primarySkills)
        ? body.primarySkills
            .filter((skill): skill is string => typeof skill === "string")
            .map((skill) => skill.trim().slice(0, 80))
            .filter(Boolean)
            .slice(0, 8)
        : [],
      proofStatements,
      currentAsk: body.currentAsk?.trim(),
      privacy,
      projectUrl: body.projectUrl?.trim(),
      githubRepoUrl: body.githubRepoUrl?.trim(),
      coverImageUrl: body.coverImageUrl?.trim(),
      openRoles,
      evidenceBindings: customUrls.length > 0 ? { customUrls } : {},
      ...(curation ? { curation } : {}),
      ...(order !== undefined ? { order } : {}),
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    logger.error("Error creating project:", err);
    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 },
    );
  }
}
