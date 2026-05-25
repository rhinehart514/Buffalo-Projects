/** @type {import('next-sitemap').IConfig} */
module.exports = {
  siteUrl: process.env.SITE_URL || "https://buffaloprojects.com",
  generateRobotsTxt: true,
  exclude: [
    "/api/*",
    "/edit/*",
    "/dashboard/*",
    "/settings/*",
    "/signin",
    "/signup",
    "/programs",
    "/programs/*",
  ],
};
