/** @type {import('next-sitemap').IConfig} */
module.exports = {
  siteUrl: process.env.SITE_URL || "https://buffaloprojects.com",
  generateRobotsTxt: true,
  exclude: [
    "/api/*",
    "/edit/*",
    "/dashboard/*",
    "/design",
    "/design/*",
    "/settings/*",
    "/signin",
    "/signup",
    "/programs",
    "/programs/*",
  ],
  robotsTxtOptions: {
    // Explicit allowlist for AI answer-engine + training crawlers (the GEO
    // citation lever). `User-agent: *` already permits them implicitly; these
    // lines make intent explicit and survive future tightening of the `*` rule.
    // NOTE: the Vercel `ai_bots` managed firewall rule must NOT be "deny" or the
    // bots get a 403 before robots.txt is ever read.
    policies: [
      { userAgent: "GPTBot", allow: "/" },
      { userAgent: "OAI-SearchBot", allow: "/" },
      { userAgent: "ChatGPT-User", allow: "/" },
      { userAgent: "ClaudeBot", allow: "/" },
      { userAgent: "anthropic-ai", allow: "/" },
      { userAgent: "Claude-SearchBot", allow: "/" },
      { userAgent: "Claude-User", allow: "/" },
      { userAgent: "PerplexityBot", allow: "/" },
      { userAgent: "Perplexity-User", allow: "/" },
      { userAgent: "Google-Extended", allow: "/" },
      { userAgent: "Bingbot", allow: "/" },
      { userAgent: "*", allow: "/" },
    ],
  },
};
