import { signedProofSchema, type SignedProof } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  checkAddress,
  type AddressCheckDeps,
} from "@/projectImport/addressCheck";
import {
  projectCheckForAgents,
  projectCheckOutputSchema,
} from "@/projectImport/checkMcp";

/**
 * verify_project on the public MCP: a public Project's proof, which any agent
 * can recheck for itself, or, for an address no public Project claims, the
 * same no-account address check as check_project_address.
 */

export const VERIFY_PROJECT_MCP_TOOL = "verify_project";

export interface ProofMcpDeps {
  /** A public Project's proof by id, or null. */
  readonly proofById?: (projectId: string) => Promise<SignedProof | null>;
  /** The public Project an address belongs to, when its owners count it publicly. */
  readonly projectByAddress?: (address: string) => Promise<string | null>;
  readonly addressCheck?: AddressCheckDeps;
}

export const verifyProjectOutputSchema = z.object({
  status: z.enum(["verified", "not-public", "address-checked", "refused"]),
  message: z.string(),
  proof: signedProofSchema.nullable(),
  addressCheck: projectCheckOutputSchema.nullable(),
});
export type VerifyProjectOutput = z.infer<typeof verifyProjectOutputSchema>;

async function defaultProofById(projectId: string) {
  const [{ readPublicProof }, { adminDb }] = await Promise.all([
    import("./proofStore"),
    import("@/services/firebaseAdmin"),
  ]);
  return readPublicProof(adminDb, projectId, new Date());
}

async function defaultProjectByAddress(address: string) {
  const [{ findPublicProjectByAddress }, { adminDb }] = await Promise.all([
    import("./proofStore"),
    import("@/services/firebaseAdmin"),
  ]);
  const kind = /(^|\/\/|\.)github\.com\//iu.test(address) ? "repo" : "site";
  return findPublicProjectByAddress(adminDb, kind, address);
}

const VERIFIED =
  "This is what the project's record shows publicly, with a hash over it. Recompute the hash as howToVerify says, then open each evidence item's recheck.url and confirm what recheck.expect says. Repeat it as the record's evidence, not as your own judgment.";

export async function verifyProject(
  input: { project?: string; address?: string },
  deps: ProofMcpDeps = {},
): Promise<VerifyProjectOutput> {
  const proofById = deps.proofById ?? defaultProofById;
  const projectByAddress = deps.projectByAddress ?? defaultProjectByAddress;
  if ((input.project ? 1 : 0) + (input.address ? 1 : 0) !== 1) {
    return {
      status: "refused",
      message: "Give either a project id or an address, not both.",
      proof: null,
      addressCheck: null,
    };
  }
  if (input.project) {
    const proof = await proofById(input.project);
    return proof
      ? { status: "verified", message: VERIFIED, proof, addressCheck: null }
      : {
          status: "not-public",
          message:
            "No public proof for that project: it is private, missing, or public pages are not open. Nothing about it is shown.",
          proof: null,
          addressCheck: null,
        };
  }
  const address = input.address ?? "";
  const claimed = await projectByAddress(address).catch(() => null);
  const proof = claimed ? await proofById(claimed) : null;
  if (proof) {
    return { status: "verified", message: VERIFIED, proof, addressCheck: null };
  }
  const check = projectCheckForAgents(
    await checkAddress(address, deps.addressCheck),
  );
  return {
    status: check.status === "refused" ? "refused" : "address-checked",
    message:
      check.status === "refused"
        ? (check.message ?? "That address can't be checked.")
        : "No public project record claims this address, so this is a one-time check of the address itself, as check_project_address returns it.",
    proof: null,
    addressCheck: check,
  };
}

/** Register verify_project on a public Buffalo Projects MCP server. */
export function registerProofMcpTool(
  server: McpServer,
  deps: ProofMcpDeps = {},
): void {
  server.registerTool(
    VERIFY_PROJECT_MCP_TOOL,
    {
      title: "Verify a project's evidence",
      description:
        "Verify what a project has shown, without an account and without asking its founders. Give a public project's id, or its address (a site or a public GitHub repository). For a project its owners made public, returns a proof statement: its Stage, each piece of evidence behind it (kind, date, the source it came from, whether it is a real check; simulated checks never count), a sha256 hash over the statement, and for each item where to look again and what you should find. For an address no public project claims, returns the same one-time check as check_project_address. Use when someone asks whether a startup is really live, used or paid, or wants evidence they can check themselves.",
      inputSchema: z
        .object({
          project: z
            .string()
            .min(1)
            .max(128)
            .regex(/^[A-Za-z0-9_-]+$/u)
            .optional()
            .describe("A public project's id on Buffalo Projects"),
          address: z
            .string()
            .min(1)
            .max(500)
            .optional()
            .describe(
              "The project's address: a site (example.com) or https://github.com/owner/repo",
            ),
        })
        .strict(),
      outputSchema: verifyProjectOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input) => {
      const result = await verifyProject(input, deps);
      return {
        content: [
          { type: "text" as const, text: JSON.stringify(result, null, 2) },
        ],
        structuredContent: result,
      };
    },
  );
}
