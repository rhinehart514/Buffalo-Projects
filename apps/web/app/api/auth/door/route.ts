import { doorRequestDependencies } from "@/composition/emailDoor";
import { createDoorRequestHandler } from "@/emailDoor/requestHandler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/auth/door { email, intent?, returnTo? }: send one sign-in link. */
export const POST = createDoorRequestHandler(doorRequestDependencies());
