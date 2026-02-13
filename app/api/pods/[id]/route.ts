import { NextResponse } from "next/server";
import { getPod, listBuilders } from "@/services/acceleratorService";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const pod = await getPod(id);
    if (!pod) {
      return NextResponse.json({ error: "Pod not found" }, { status: 404 });
    }

    // Get all builders in this pod
    const allBuilders = await listBuilders(pod.cohort);
    const members = allBuilders.filter((b) => pod.memberIds.includes(b.uid));

    return NextResponse.json({ pod, members });
  } catch (err) {
    console.error("Error fetching pod:", err);
    return NextResponse.json(
      { error: "Failed to fetch pod" },
      { status: 500 }
    );
  }
}
