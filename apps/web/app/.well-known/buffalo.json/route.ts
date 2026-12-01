import { PUBLIC_SCHEMA_URLS } from "@/composition/publicSchemas";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";
import { PUBLIC_SITE_URL, publicPageUrl } from "@/lib/publicPages";
import { SITE_STATEMENT } from "@/lib/siteIdentity";

/** Machine-readable public facts for agents and crawlers. */

export const revalidate = 3600;

const PUBLIC_FACTS = {
  name: "Buffalo Projects",
  description: `${SITE_STATEMENT} It is a public-benefit initiative that keeps releasing useful technology for the region. The Map, Jobs, Events, and source-backed Organization pages are the current public releases. Foundations for operator-controlled Spaces, private Cohorts, public MCP reads, and embeds exist in the software but are not evidence of adoption. Everything Buffalo Projects provides to an individual is free, and each person stays in control.`,
  version: "4",
  site: PUBLIC_SITE_URL,
  current_status: {
    organizations:
      "A public index, source-backed Organization pages, and an API compile published Jobs and Events without replacing the credited source. A signed-in person with a verified email may request stewardship; review never grants access automatically.",
    spaces:
      "Spaces are independently operated physical environments. No operator-approved active Space is currently published. 469 Franklin Makerspace is a separate initiative and the initial flagship Space for Buffalo Projects. It remains independently owned and operated.",
    cohorts:
      "Cohorts are private-first groups whose participants choose to continue together. They may meet virtually and later request a Space. Only authorized public summaries are exposed, and no cohort is active.",
    open_cohort:
      "A free night every Tuesday, 6–9 pm, at 469 Franklin Makerspace, a separate initiative: a check-in, not co-working, where everyone shares what got done and what's next, then open time for feedback. No registration is needed to attend. The updates form on /cohorts/october-13 records interest in email updates; it does not create a Cohort, membership, application, selection decision, or confirmed seat.",
    accounts_and_management:
      "People authenticate individually when they need account recovery, repeated private access, or authority to work on an Organization's record. An Organization's team at /app/team works its record through grants. Organizations, Spaces, and Cohorts are not account types or shared logins. An account used to work on an Organization does not create a Builder, handle, profile, or Project.",
    public_mcp:
      "The accountless /mcp endpoint provides rate-limited, read-only access to source-backed Organizations, operator-approved Spaces, and public Cohort summaries. It does not expose private or management data.",
    authenticated_network_mcp:
      "The separate /network-mcp management endpoint has strict resource and audience contracts. No OAuth provider is configured, so it fails closed and is not currently available.",
    embeds:
      "Read-only Organization, Space, and Cohort embeds are implemented. Each requires a server-owned configuration with exact HTTPS origins. No public embed is provisioned by default.",
    jobs: `Free, source-attributed Buffalo and Western New York Jobs on the public Map. ${PUBLIC_JOBS_MACHINE_STATUS}`,
    events:
      "Free, independently attributed Buffalo and Western New York Events on the public Map. Confirm current details with the named organizer.",
    outcomes:
      "No attendance, usefulness, return, placement, adoption, or community outcome is claimed.",
  },
  current_actions: {
    explore_organizations: publicPageUrl("/organizations"),
    organization_record: publicPageUrl("/organizations/{slug}"),
    request_organization_stewardship: publicPageUrl(
      "/organizations/{slug}/claim",
    ),
    organization_api: publicPageUrl("/api/organizations/{idOrSlug}"),
    // These keys are a published contract; the pages they named merged into
    // the Tuesday nights page on November 30, 2026.
    explore_spaces: publicPageUrl("/cohorts/october-13"),
    space_469_planning: publicPageUrl("/cohorts/october-13"),
    register_interest: publicPageUrl("/cohorts/october-13#updates"),
    browse_jobs: publicPageUrl("/jobs"),
    browse_events: publicPageUrl("/events"),
    public_mcp: publicPageUrl("/mcp"),
    jobs_mcp: publicPageUrl("/api/jobs/mcp"),
    events_mcp: publicPageUrl("/api/events/mcp"),
    jobs_api: publicPageUrl("/api/jobs"),
    developer_docs: publicPageUrl("/developers"),
    embed_client: publicPageUrl("/embed/client.js"),
    read_about: publicPageUrl("/about"),
  },
  trust_boundaries: [
    "Everything Buffalo Projects provides to an individual is free, and the person stays in charge of their work, identity, relationships, and consequential choices.",
    "Organizations are durable actors, not accounts, tenants, or shared logins.",
    "Organization pages and APIs compile source-backed records; credited sources retain authority over their Jobs, Events, rules, and decisions.",
    "Organizations can keep their own websites and participation routes. Buffalo Projects provides discovery, related public activity, and optional technology; listing an Organization or Space does not transfer its operations to Buffalo Projects.",
    "Interest registration is not an application, selection, membership, or confirmed seat.",
    "Cohort membership, participant identity, meeting links, and private work remain private unless an owner deliberately shares them.",
    "469 Franklin Makerspace is a separate initiative that remains independently owned and operated.",
    "Spaces require operator authority and are not every event venue or a claim of Buffalo Projects ownership.",
    "Events remain source-neutral and organizer-owned whether or not they happen at a Space.",
    "Public MCP is read-only and never returns grants, invitations, participant identity, private Cohort context, meeting links, Firebase UIDs, or unpublished fields.",
    "Embed responses are read-only, use exact HTTPS origin allowlists, and do not receive administrator credentials.",
    "Signed-in private Projects and deliberate sharing do not provide autonomous work execution or open-ended project support.",
    "Inherited developer tools are not required for participation in the planned working room.",
  ],
  inherited_developer_capabilities: {
    status:
      "Implemented lineage for existing account holders and developers; not the current public offer.",
    public_record_html: publicPageUrl("/b/{handle}"),
    public_record_json: publicPageUrl("/b/{handle}/json"),
    public_builder_api: publicPageUrl("/api/builders/{handle}"),
    public_project_html: publicPageUrl("/b/{handle}/{projectId}"),
    developers: publicPageUrl("/developers"),
    cli_package: "buffalo-projects",
    mcp_package: "buffalo-projects-mcp",
  },
  machine_context: {
    agents_md: publicPageUrl("/agents.md"),
    llms_txt: publicPageUrl("/llms.txt"),
    about: publicPageUrl("/about"),
    jobs_methodology: publicPageUrl("/data/jobs#method"),
    record_schemas: PUBLIC_SCHEMA_URLS,
  },
};

export function GET() {
  return Response.json(PUBLIC_FACTS, {
    headers: {
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
