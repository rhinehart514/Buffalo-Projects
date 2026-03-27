import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { getProjects, createProject } from "@/services/projectService";

export async function GET(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const projects = await getProjects(decoded.uid);
    return NextResponse.json({ projects });
  } catch (err) {
    console.error("Error fetching projects:", err);
    return NextResponse.json(
      { error: "Failed to fetch projects" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      title?: string;
      description?: string;
      privacy?: string;
      workspaceCode?: string;
      projectUrl?: string;
      githubRepoUrl?: string;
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

    const project = await createProject(decoded.uid, {
      title: body.title.trim(),
      description: body.description?.trim(),
      privacy,
      workspaceCode: body.workspaceCode,
      projectUrl: body.projectUrl?.trim(),
      githubRepoUrl: body.githubRepoUrl?.trim(),
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    console.error("Error creating project:", err);
    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 },
    );
  }
}
