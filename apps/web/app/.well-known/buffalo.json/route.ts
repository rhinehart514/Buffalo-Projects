import { PUBLIC_SCHEMA_URLS } from "@/composition/publicSchemas";
import { PUBLIC_JOBS_MACHINE_STATUS } from "@/jobs/publicMetadata";
import { PUBLIC_SITE_URL, publicPageUrl } from "@/lib/publicPages";
import { SITE_STATEMENT } from "@/lib/siteIdentity";

/** Machine-readable public facts for agents and crawlers. */

export const revalidate = 3600;

const PUBLIC_FACTS = {
  name: "Buffalo Projects",
  description: `${SITE_STATEMENT} It is a public-benefit initiative that keeps releasing useful technology for the region. The Map, Jobs, Events, source-backed Organization pages, and Builders with their public projects are the current public releases. Public MCP reads and Organization embeds exist in the software but are not evidence of adoption. Everything Buffalo Projects provides to an individual is free, and each person stays in control.`,
  version: "6",
  site: PUBLIC_SITE_URL,
  current_status: {
    organizations:
      "A public index, source-backed Organization pages, and an API compile published Jobs and Events without replacing the credited source. A signed-in person with a verified email may request stewardship; review never grants access automatically.",
    tuesday_nights:
      "Startup people and business leaders meet in person every Tuesday, 6–9 pm, at 469 Franklin Makerspace. 469 Franklin is independently operated; Buffalo Projects does not own or run it. Free; no registration is needed to attend. The /tuesdays form records interest for updates; it does not create a membership, application, selection decision, or confirmed seat.",
    accounts_and_management:
      "People authenticate individually when they need account recovery, repeated private access, or authority to work on an Organization's record. Organizations are not account types or shared logins. An account used to work on an Organization does not create a Builder, handle, profile, or Project.",
    builders:
      "Builders sign in with GitHub and keep a private account: their public repositories come in already read, and only they see their Projects. A Project shows its Stage (Idea, Building, Live, Used, Paid), computed from what its repository or site wrote and never typed, with every fact and dated line naming its source and when it was read. A Project leaves only by an unlisted link its owner sends and can turn off. Nothing about a builder is public.",
    public_mcp:
      "The accountless /mcp endpoint provides rate-limited, read-only access to source-backed Organizations with their Jobs and Events, and to checking any public repository or site by its address (check_project_address). Builder and Project reads (get_builder, list_projects, get_project, verify_project) answer nothing while builder pages are closed, which they are. It does not expose private or management data.",
    authenticated_network_mcp:
      "The separate /network-mcp management endpoint has strict resource and audience contracts. No OAuth provider is configured, so it fails closed and is not currently available.",
    embeds:
      "Read-only Organization embeds are implemented. Each requires a server-owned configuration with exact HTTPS origins. No public embed is provisioned by default.",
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
    tuesday_nights: publicPageUrl("/tuesdays"),
    register_interest: publicPageUrl("/tuesdays#interest"),
    browse_jobs: publicPageUrl("/jobs"),
    browse_events: publicPageUrl("/events"),
    public_mcp: publicPageUrl("/mcp"),
    jobs_mcp: publicPageUrl("/api/jobs/mcp"),
    events_mcp: publicPageUrl("/api/events/mcp"),
    jobs_api: publicPageUrl("/api/jobs"),
    developer_docs: publicPageUrl("/developers"),
    embed_client: publicPageUrl("/embed/client.js"),
    read_about: publicPageUrl("/about"),
    check_a_project: publicPageUrl("/check"),
    browse_builders: publicPageUrl("/builders"),
    builder_page: publicPageUrl("/b/{handle}"),
    builder_json: publicPageUrl("/b/{handle}/json"),
    builder_api: publicPageUrl("/api/builders/{handle}"),
    builders_api: publicPageUrl("/api/builders/public"),
    project_page: publicPageUrl("/b/{handle}/{projectId}"),
    project_badge: publicPageUrl("/b/{handle}/{projectId}/badge.svg"),
  },
  trust_boundaries: [
    "Everything Buffalo Projects provides to an individual is free, and the person stays in charge of their work, identity, relationships, and consequential choices.",
    "Organizations are durable actors, not accounts, tenants, or shared logins.",
    "Organization pages and APIs compile source-backed records; credited sources retain authority over their Jobs, Events, rules, and decisions.",
    "Organizations can keep their own websites and participation routes. Buffalo Projects provides discovery, related public activity, and optional technology; listing an Organization does not transfer its operations to Buffalo Projects.",
    "Interest registration is not an application, selection, membership, or confirmed seat.",
    "Participant identity, meeting links, and private work remain private unless an owner deliberately shares them.",
    "469 Franklin Makerspace is a separate initiative that remains independently owned and operated.",
    "Events remain source-neutral and organizer-owned wherever they happen.",
    "Public MCP is read-only and never returns grants, invitations, participant identity, meeting links, Firebase UIDs, or unpublished fields.",
    "Embed responses are read-only, use exact HTTPS origin allowlists, and do not receive administrator credentials.",
    "Signed-in private Projects and deliberate sharing do not provide autonomous work execution or open-ended project support.",
    "Inherited developer tools are not required to come on Tuesday nights.",
  ],
  inherited_developer_capabilities: {
    status:
      "Developer tools for builders' own projects, run locally with the builder's key. The builder and project addresses below are the same as current_actions.",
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
    jobs_methodology: publicPageUrl("/methodology/jobs-and-events"),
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
