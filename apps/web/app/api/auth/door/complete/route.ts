import { createDoorCompleteHandler } from "@/emailDoor/complete";
import { doorCompleteDependencies } from "@/emailDoor/wiring";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/auth/door/complete { door }: finish what the link was sent for. */
export const POST = createDoorCompleteHandler(doorCompleteDependencies());
