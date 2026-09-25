import {
  PUBLIC_SCHEMA_NAMES,
  publicJsonSchema,
} from "@/composition/publicSchemas";

/** JSON Schema for each published record type, generated from its zod contract. */

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return PUBLIC_SCHEMA_NAMES.map((name) => ({ name }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const schema = publicJsonSchema((await params).name);
  if (!schema) {
    return Response.json({ error: "Unknown schema" }, { status: 404 });
  }
  return Response.json(schema, {
    headers: {
      "Content-Type": "application/schema+json",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
