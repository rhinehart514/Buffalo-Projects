import { createPublicMapObjectHandler } from "./handler";

import { getPublicMapObjectInspectorProjection } from "@/map/data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const getObject = createPublicMapObjectHandler({
  getProjection: getPublicMapObjectInspectorProjection,
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ itemId: string }> },
): Promise<Response> {
  const { itemId } = await context.params;
  return getObject(itemId);
}
