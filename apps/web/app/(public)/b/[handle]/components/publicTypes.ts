import type {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/domainService";

export type PublicBuilder = NonNullable<
  Awaited<ReturnType<typeof getBuilderByHandle>>
>;

export type PublicProject = Awaited<
  ReturnType<typeof getBuilderProjects>
>[number];

export type PublicVouch = Awaited<
  ReturnType<typeof getVouchesForBuilder>
>[number];

/** A resolved co-owner for "built with" credit on a shared project. */
export interface CoBuilderCredit {
  handle: string | null;
  name: string;
  contribution: string | null;
}

/**
 * A client-serialized project plus the resolved OTHER owners of it (relative
 * to the page being viewed). Empty/absent for solo projects.
 */
export type PublicProjectClient = PublicProject & {
  coBuilders?: CoBuilderCredit[];
};
