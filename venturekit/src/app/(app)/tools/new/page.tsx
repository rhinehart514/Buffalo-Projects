"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ToolBuilder } from "@/components/tool-builder";
import type { ToolType } from "@/types";

export default function NewToolPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type") as ToolType | null;

  const handleSave = async (tool: {
    name: string;
    description?: string;
    instructions?: string;
    type: ToolType;
    schema: string;
  }) => {
    const response = await fetch("/api/tools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tool),
    });

    const result = await response.json();

    if (result.success) {
      router.push(`/tools/${result.data.id}`);
    } else {
      throw new Error(result.error);
    }
  };

  return (
    <div className="h-[calc(100vh-4rem)] lg:h-screen">
      <ToolBuilder
        initialTool={
          typeParam
            ? {
                name: "",
                type: typeParam,
                components: [],
              }
            : undefined
        }
        onSave={handleSave}
        className="h-full"
      />
    </div>
  );
}
