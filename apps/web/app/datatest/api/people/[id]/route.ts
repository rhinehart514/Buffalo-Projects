import { commonsHttp } from "@/community-commons/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return commonsHttp.readPerson((await context.params).id);
}
