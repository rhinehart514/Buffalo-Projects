import { z } from "zod";

import { CannotCall, type Capability } from "@/kernel/contract";
import type { Kernel } from "@/kernel/kernel";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";

/** A field without its optional, nullable and default wrappers. */
function plainField(schema: z.core.$ZodType): z.core.$ZodType {
  if (
    schema instanceof z.ZodOptional ||
    schema instanceof z.ZodNullable ||
    schema instanceof z.ZodDefault ||
    schema instanceof z.ZodPrefault ||
    schema instanceof z.ZodCatch
  ) {
    return plainField(schema.def.innerType);
  }
  return schema instanceof z.ZodPipe ? plainField(schema.def.in) : schema;
}

/** An address only holds text, so each value is read as its field's type. */
const asJson = z.json();

function readValue(
  schema: z.core.$ZodType,
  text: string,
): z.core.util.JSONType {
  const field = plainField(schema);
  if (field instanceof z.ZodNumber) {
    return text.trim() === "" ? Number.NaN : Number(text);
  }
  if (field instanceof z.ZodBoolean) {
    return text === "true" ? true : text === "false" ? false : text;
  }
  if (field instanceof z.ZodString || field instanceof z.ZodEnum) {
    return text;
  }
  try {
    return asJson.parse(JSON.parse(text));
  } catch {
    return text;
  }
}

function inputFrom(
  capability: Capability,
  params: URLSearchParams,
  also: Readonly<Record<string, string>>,
): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const [key, text] of params) {
    if (key === "via") {
      continue;
    }
    const name = also[key] ?? key;
    const shape: Readonly<Record<string, z.core.$ZodType>> =
      capability.input.shape;
    const field = shape[name];
    if (!field) {
      throw new CannotCall("input", `Unknown parameter: ${key}`);
    }
    input[name] ??= readValue(field, text);
  }
  return input;
}

const STATUS = { unknown: 404, input: 400, nested: 400 } as const;

function refused(error: CannotCall): Response {
  return jsonResponse(
    { error: error.message },
    {
      status: STATUS[error.kind],
      headers: { "Cache-Control": CACHE_CONTROL.noStore },
    },
  );
}

/** GET for any capability: its input as parameters, its answer as JSON. */
export async function getCapability(
  kernel: Kernel,
  name: string,
  request: Request,
  /** Other names a parameter goes by, such as q for query. */
  also: Readonly<Record<string, string>> = {},
): Promise<Response> {
  try {
    const capability = kernel.get(name);
    const input = capability
      ? inputFrom(capability, new URL(request.url).searchParams, also)
      : {};
    const { output } = await kernel.callByName(name, input);
    return jsonResponse(output, {
      headers: {
        "Cache-Control": "public, max-age=30, s-maxage=300, must-revalidate",
        Vary: "Accept",
      },
    });
  } catch (error) {
    if (error instanceof CannotCall) {
      return refused(error);
    }
    throw error;
  }
}
