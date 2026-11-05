import { z } from "zod";

import { stableHash } from "./graph";
import type { Extraction, SourceDocument } from "./integrations";

// Integration agents submit data-only selectors. No downloaded code, eval, shell or arbitrary headers.
export const recipeSchema = z
  .object({
    id: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
    sourceUrl: z.url(),
    version: z.number().int().positive(),
    mechanism: z.literal("json-path"),
    recordsPath: z.array(z.string().max(100)).max(10),
    idField: z.string().max(100),
    titleField: z.string().max(100),
    urlField: z.string().max(100).optional(),
    typeField: z.string().max(100).optional(),
    localityFields: z.array(z.string().max(100)).max(10),
  })
  .strict();
export type IntegrationRecipe = z.infer<typeof recipeSchema>;
export function applyRecipe(
  doc: SourceDocument,
  recipe: IntegrationRecipe,
): Extraction {
  const objectSchema = z.record(z.string(), z.json());
  let value: z.infer<ReturnType<typeof z.json>> | undefined = z
    .json()
    .parse(JSON.parse(doc.body));
  for (const key of recipe.recordsPath) {
    if (["__proto__", "prototype", "constructor"].includes(key)) {
      value = undefined;
      break;
    }
    const object = objectSchema.safeParse(value);
    const array = z.array(z.json()).safeParse(value);
    if (object.success && Object.hasOwn(object.data, key)) {
      value = object.data[key];
    } else if (array.success && /^(0|[1-9][0-9]*)$/.test(key)) {
      value = array.data[Number(key)];
    } else {
      value = undefined;
    }
  }
  const array = z.array(z.json()).safeParse(value);
  if (!array.success) {
    throw new Error("Recipe recordsPath did not resolve to an array");
  }
  const records = array.data.slice(0, 1000).flatMap((raw) => {
    const object = objectSchema.safeParse(raw);
    if (!object.success) {
      return [];
    }
    const data = object.data;
    const externalId = z
      .union([z.string(), z.number()])
      .safeParse(data[recipe.idField]);
    const title = z.string().safeParse(data[recipe.titleField]);
    if (!externalId.success || !title.success) {
      return [];
    }
    const url = z.string().safeParse(data[recipe.urlField ?? ""]);
    const type = z.string().safeParse(data[recipe.typeField ?? ""]);
    return [
      {
        externalId: String(externalId.data),
        title: title.data,
        url: url.success ? url.data : doc.url,
        type: type.success ? type.data : "SourceRecord",
        data,
        localityText: recipe.localityFields
          .map((key) => {
            const text = z.string().safeParse(data[key]);
            return text.success ? text.data : JSON.stringify(data[key] ?? "");
          })
          .join(" "),
      },
    ];
  });
  if (array.data.length && !records.length) {
    throw new Error("Recipe did not extract any valid records");
  }
  return {
    mechanism: `recipe:${recipe.id}:v${recipe.version}`,
    records,
    links: [],
    complete: false,
  };
}

export function recipeStorageId(
  recipe: Pick<IntegrationRecipe, "id" | "sourceUrl" | "version">,
): string {
  return stableHash({
    id: recipe.id,
    source: recipe.sourceUrl,
    version: recipe.version,
  });
}
