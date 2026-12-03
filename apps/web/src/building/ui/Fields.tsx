"use client";

import { z } from "zod";

export function valueOf(data: FormData, name: string): string {
  return z
    .string()
    .parse(data.get(name) ?? "")
    .trim();
}
