import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { createClass, listProfessorClasses } from "@/services/classService";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const classes = await listProfessorClasses(decoded.uid);
    return NextResponse.json({ classes });
  } catch (err) {
    console.error("Error fetching classes:", err);
    return NextResponse.json(
      { error: "Failed to fetch classes" },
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
      name?: string;
      semester?: string;
      institution?: string;
    };

    if (!body.name?.trim()) {
      return NextResponse.json({ error: "name is required" }, { status: 400 });
    }

    if (body.name.length > 200) {
      return NextResponse.json(
        { error: "name must be under 200 characters" },
        { status: 400 },
      );
    }

    const newClass = await createClass({
      name: body.name.trim(),
      professorId: decoded.uid,
      semester: body.semester?.trim(),
      institution: body.institution?.trim(),
    });

    return NextResponse.json({ class: newClass }, { status: 201 });
  } catch (err) {
    console.error("Error creating class:", err);
    return NextResponse.json(
      { error: "Failed to create class" },
      { status: 500 },
    );
  }
}
