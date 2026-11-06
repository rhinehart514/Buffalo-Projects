import type { PublicPageDescriptor } from "@/lib/publicPages";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "Vision",
      description:
        "What Buffalo Projects builds next. Live: every Western New York job as open data and a monthly jobs report. Testing this winter: a profile that keeps what you shipped and who you built it with. Later: real projects from WNY organizations, events you check in to, and a home for builders. Its free email list sends one email when each piece ships. Formerly called Build Season; /build-season redirects here. MCP: get_buffalo_projects_vision.",
    },
  },
  path: "/vision",
  lastModified: "2026-10-27",
  changeFrequency: "monthly",
  priority: 0.5,
};
