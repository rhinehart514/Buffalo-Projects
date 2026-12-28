import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { openKernel } from "@/capabilities/all";
import { AutoView, type AutoField } from "@/capabilities/AutoView";
import { VIEWS } from "@/capabilities/views";
import { IndexPage } from "@/components/patterns/IndexPage";
import type { Capability } from "@/kernel/contract";
import { isText } from "@/kernel/json";
import { neededFields, plain, fieldsOf } from "@/kernel/shape";

export const dynamic = "force-dynamic";

interface Named {
  readonly params: Promise<{ readonly name: string }>;
}

export async function generateMetadata({ params }: Named): Promise<Metadata> {
  const capability = openKernel().get((await params).name);
  return {
    title: capability?.title ?? "Not found",
    robots: { index: false, follow: false },
  };
}

function autoFields({ input }: Capability): AutoField[] {
  const needed = new Set(neededFields(input));
  return Object.entries(fieldsOf(input)).map(([name, schema]) => {
    const field = plain(schema);
    const start = z.json().safeParse(z.safeParse(schema, undefined).data);
    return {
      name,
      about: z.globalRegistry.get(schema)?.description ?? null,
      type:
        field instanceof z.ZodNumber
          ? "number"
          : field instanceof z.ZodObject || field instanceof z.ZodArray
            ? "json"
            : "text",
      options: field instanceof z.ZodEnum ? field.options.map(String) : [],
      needed: needed.has(name),
      start:
        !start.success || start.data === null
          ? ""
          : isText(start.data)
            ? start.data
            : JSON.stringify(start.data),
    };
  });
}

/** Any open capability's page: its own screen, or one drawn from its shape. */
export default async function CapabilityPage({ params }: Named) {
  const capability = openKernel().get((await params).name);
  if (!capability) {
    notFound();
  }
  const View = VIEWS[capability.name];
  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title={capability.title}
      summary={null}
    >
      {View ? (
        <View />
      ) : (
        <AutoView
          name={capability.name}
          fields={autoFields(capability)}
          act={capability.effect === "reads" ? "Show" : "Do it"}
        />
      )}
    </IndexPage>
  );
}
