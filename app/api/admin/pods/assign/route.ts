import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  listBuilders,
  createPod,
  updateBuilder,
} from "@/services/acceleratorService";

const NATO_ALPHABET = [
  "Alpha",
  "Bravo",
  "Charlie",
  "Delta",
  "Echo",
  "Foxtrot",
  "Golf",
  "Hotel",
  "India",
  "Juliet",
  "Kilo",
  "Lima",
  "Mike",
  "November",
  "Oscar",
  "Papa",
  "Quebec",
  "Romeo",
  "Sierra",
  "Tango",
  "Uniform",
  "Victor",
  "Whiskey",
  "X-ray",
  "Yankee",
  "Zulu",
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      cohort?: string;
      podSize?: number;
    };
    const cohort = body.cohort ?? "spring-2026";
    const podSize = body.podSize ?? 5;

    if (podSize < 3 || podSize > 10) {
      return NextResponse.json(
        { error: "podSize must be between 3 and 10" },
        { status: 400 },
      );
    }

    // List all builders in the cohort who don't have a podId
    const allBuilders = await listBuilders(cohort);
    const unassigned = allBuilders.filter((b) => !b.podId);

    if (unassigned.length === 0) {
      return NextResponse.json(
        { error: "No unassigned builders in this cohort", cohort },
        { status: 400 },
      );
    }

    // Shuffle randomly
    const shuffled = shuffle(unassigned);

    // Split into groups of podSize
    const groups: (typeof shuffled)[] = [];
    for (let i = 0; i < shuffled.length; i += podSize) {
      groups.push(shuffled.slice(i, i + podSize));
    }

    // Merge last group if too small (< 3 members)
    if (groups.length > 1 && groups[groups.length - 1]!.length < 3) {
      const lastGroup = groups.pop()!;
      groups[groups.length - 1]!.push(...lastGroup);
    }

    // Create pods and update builders
    const createdPods = [];

    for (let i = 0; i < groups.length; i++) {
      const group = groups[i]!;
      const name = `Pod ${NATO_ALPHABET[i % NATO_ALPHABET.length]}`;
      const memberIds = group.map((b) => b.uid);

      // First member becomes the lead
      const pod = await createPod({
        name,
        leadId: memberIds[0]!,
        memberIds,
      });

      // Update each builder's podId and mode
      for (const builder of group) {
        await updateBuilder(builder.uid, {
          podId: pod.id,
          mode: "cohort",
        });
      }

      createdPods.push({
        ...pod,
        members: group.map((b) => ({ uid: b.uid, name: b.name })),
      });
    }

    return NextResponse.json(
      {
        cohort,
        podsCreated: createdPods.length,
        buildersAssigned: unassigned.length,
        pods: createdPods,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("Error assigning pods:", err);
    return NextResponse.json(
      { error: "Failed to assign pods" },
      { status: 500 },
    );
  }
}
