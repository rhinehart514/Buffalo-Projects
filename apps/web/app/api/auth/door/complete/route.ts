import { doorCompleteDependencies } from "@/composition/emailDoor";
import { createDoorCompleteHandler } from "@/emailDoor/complete";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/auth/door/complete { door }: finish what the link was sent for. */
export const POST = createDoorCompleteHandler(doorCompleteDependencies());
