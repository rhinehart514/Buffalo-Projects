import { z } from "zod";

import { parseSpaceRecord } from "./contracts";
import { compileSpaceManagementPreview } from "./projections";

const previewResponseSchema = z.object({
  space: z.unknown().optional().transform(parseSpaceRecord),
  place: z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    address: z.string().optional(),
  }),
  operators: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      href: z.string().nullable(),
    }),
  ),
});

export async function readSpaceManagementPreview(response: Response) {
  const payload = previewResponseSchema.parse(await response.json());
  const space = compileSpaceManagementPreview(payload.space, {
    place: payload.place,
    organizations: new Map(
      payload.operators.map((operator) => [operator.id, operator]),
    ),
  });
  if (!space) {
    throw new Error(
      "This Space needs a confirmed place and operator before it can be previewed.",
    );
  }
  return { space, connections: { operators: payload.operators, events: [] } };
}
