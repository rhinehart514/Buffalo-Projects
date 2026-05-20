import type {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/acceleratorService";

export type PublicBuilder = NonNullable<
  Awaited<ReturnType<typeof getBuilderByHandle>>
>;

export type PublicProject = Awaited<
  ReturnType<typeof getBuilderProjects>
>[number];

export type PublicVouch = Awaited<
  ReturnType<typeof getVouchesForBuilder>
>[number];
