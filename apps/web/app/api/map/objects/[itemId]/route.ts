import { createPublicMapObjectHandler } from "./handler";

import { getPublicMapObjectInspector } from "@/composition/publicMap";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const getObject = createPublicMapObjectHandler({
  getProjection: getPublicMapObjectInspector,
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ itemId: string }> },
): Promise<Response> {
  const { itemId } = await context.params;
  return getObject(itemId);
}
