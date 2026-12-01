// Written by apps/web/scripts/fetch-organization-marks.ts. Edit only
// EXCLUDED_MARK_SITES by hand; a rerun keeps it and drops those sites.

export type OrganizationMarkKind =
  | "jsonld-logo"
  | "apple-touch-icon"
  | "svg-icon"
  | "large-icon"
  | "manifest-icon"
  | "page-logo";

export interface OrganizationMarkEntry {
  /** Our own path to the cached file, under public/marks/. */
  readonly file: string;
  /** The organization's homepage the mark was declared on. */
  readonly sourceUrl: string;
  /** The image as the homepage linked it. */
  readonly imageUrl: string;
  readonly kind: OrganizationMarkKind;
  readonly fetchedAt: string;
}

/** Sites whose mark was looked at and refused, by file slug, with why. */
export const EXCLUDED_MARK_SITES = {
  "acvauctions-com": "The header's X (Twitter) icon, not ACV's logo",
  "ctg-com": "Shows its parent Cegeka's wordmark, not CTG's",
  "dickssportinggoods-jobs": "A careers share photo",
  "esource-com": "White wordmark, invisible on the light well",
  "familydollar-com": "A scheduled-maintenance notice, not the logo",
  "fergusonelectric-com": "White wordmark, invisible on the light well",
  "glory-global-com": "A customer's logo (M&T Bank) from its showcase",
  "lactalisusa-com": "A faint swoosh with no name; reads as blank",
  "northwest-bank": "The FDIC member logo, not Northwest's",
  "nypa-gov": "The site's chat assistant icon, not NYPA's logo",
  "ubnetdef-org": "Faint wide wordmark, unreadable at 24 px",
} as const satisfies Readonly<Record<string, string>>;

/** Each organization's mark, by the name we list it under. */
export const ORGANIZATION_MARKS = {
  "43North": {
    file: "/marks/43north-org.svg",
    sourceUrl: "https://43north.org/",
    imageUrl: "https://43north.org/app/uploads/2023/10/Logo.svg",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "Andersen Corporation": {
    file: "/marks/andersenwindows-com.svg",
    sourceUrl: "https://www.andersenwindows.com/",
    imageUrl: "https://www.andersenwindows.com/aw/awfavicon.svg",
    kind: "svg-icon",
    fetchedAt: "2026-12-01",
  },
  "Aspire of WNY": {
    file: "/marks/aspirewny-org.webp",
    sourceUrl: "https://www.aspirewny.org/",
    imageUrl:
      "https://b4464289.assetcdn.net/2.0/4464289/wp-content/uploads/2020/10/cropped-favicon-180x180.png?lossy=1&strip=1&webp=1",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "AT&T": {
    file: "/marks/att-com.webp",
    sourceUrl: "https://www.att.com/",
    imageUrl: "https://www.att.com/scmsassets/other/other/logo.png",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  BNMC: {
    file: "/marks/bnmc-org.webp",
    sourceUrl: "https://bnmc.org/",
    imageUrl:
      "https://bnmc.org/nitropack_static/ulDdEuyCYHvBycWOSHQVFNQadBLIDxuY/assets/images/optimized/rev-dfed648/bnmc.org/wp-content/uploads/2021/12/cropped-bnmc_favicon-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Buffalo City Mission": {
    file: "/marks/buffalocitymission-org.webp",
    sourceUrl: "https://www.buffalocitymission.org/",
    imageUrl:
      "https://www.buffalocitymission.org/wp-content/uploads/2021/08/Image-53.png",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  "Buffalo Construction": {
    file: "/marks/buffaloconstruction-com.webp",
    sourceUrl: "https://www.buffaloconstruction.com/",
    imageUrl:
      "https://www.buffaloconstruction.com/favicon/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Buffalo Game Space": {
    file: "/marks/buffalogamespace-com.webp",
    sourceUrl: "https://www.buffalogamespace.com/",
    imageUrl:
      "https://images.squarespace-cdn.com/content/v1/60418b33e851e139836c6904/139f73a5-4023-465b-a995-1718249a94b5/bgs.png?format=1500w",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "Buffalo Niagara Partnership": {
    file: "/marks/thepartnership-org.webp",
    sourceUrl: "https://www.thepartnership.org/",
    imageUrl:
      "https://edge.growthzonecms.com/sites/1996/2022/02/favicon-0d2e0e1b-a84e-410e-a504-86bc1891e118.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Buffalo Open Coffee Club": {
    file: "/marks/716coffee-club.webp",
    sourceUrl: "https://716coffee.club/",
    imageUrl:
      "https://716coffee.club/assets/images/brand/web/bocc-badge-720.png",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  "Buffalo Projects": {
    file: "/marks/buffaloprojects-com.svg",
    sourceUrl: "https://buffaloprojects.com/",
    imageUrl: "https://buffaloprojects.com/brand/buffalo-projects-rocket.svg",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  "Buffalo Pumps (ITT)": {
    file: "/marks/buffalopumps-com.webp",
    sourceUrl: "https://www.buffalopumps.com/",
    imageUrl:
      "https://www.buffalopumps.com/files/8915/3001/1679/logo_black.png",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  Calspan: {
    file: "/marks/calspan-com.svg",
    sourceUrl: "https://calspan.com/",
    imageUrl:
      "https://calspan.com/packages/package_calspan/themes/theme_calspan/img/calspan-logo.svg",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "Canisius University": {
    file: "/marks/canisius-edu.webp",
    sourceUrl: "https://www.canisius.edu/",
    imageUrl:
      "https://www.canisius.edu/themes/custom/de_theme/dist/img/favicons/android-chrome-256x256.png",
    kind: "manifest-icon",
    fetchedAt: "2026-12-01",
  },
  CannonDesign: {
    file: "/marks/cannondesign-com.webp",
    sourceUrl: "https://www.cannondesign.com/",
    imageUrl:
      "https://www.cannondesign.com/images/favicons/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Catholic Health": {
    file: "/marks/chsbuffalo-org.webp",
    sourceUrl: "https://www.chsbuffalo.org/",
    imageUrl:
      "https://www.chsbuffalo.org/wp-content/uploads/2024/07/cropped-cropped-icon-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  Centivo: {
    file: "/marks/centivo-com.webp",
    sourceUrl: "https://centivo.com/",
    imageUrl:
      "https://centivo.com/wp-content/uploads/2023/06/cropped-Favicon-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Christa Construction": {
    file: "/marks/christa-com.webp",
    sourceUrl: "https://christa.com/",
    imageUrl:
      "https://christa.com/wp-content/uploads/2026/03/cropped-christa-icon-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Confidence Management Solutions": {
    file: "/marks/confidencems-com.webp",
    sourceUrl: "https://confidencems.com/",
    imageUrl:
      "https://confidencems.com/wp-content/uploads/2024/12/cropped-CMS-v1-01-1-1-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  CUBRC: {
    file: "/marks/cubrc-org.webp",
    sourceUrl: "https://www.cubrc.org/",
    imageUrl:
      "https://www.cubrc.org/wp-content/uploads/2024/01/cubrc-site-logo-696x696-1.png",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  "CVS Health": {
    file: "/marks/cvshealth-com.svg",
    sourceUrl: "https://www.cvshealth.com/",
    imageUrl:
      "https://www.cvshealth.com/content/dam/enterprise/cvs-enterprise/logos/CVS_Health_logo.svg",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "Delaware North / Patina Group": {
    file: "/marks/delawarenorth-com.webp",
    sourceUrl: "https://www.delawarenorth.com/",
    imageUrl: "https://www.delawarenorth.com/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Erie County": {
    file: "/marks/erie-gov.webp",
    sourceUrl: "https://www3.erie.gov/",
    imageUrl: "https://www3.erie.gov/themes/erie2021/logo.png",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "Erie County Medical Center (ECMC)": {
    file: "/marks/ecmc-edu.webp",
    sourceUrl: "https://www.ecmc.edu/",
    imageUrl:
      "https://www.ecmc.edu/wp-content/uploads/2023/03/cropped-cropped-e-logo-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Excellus BCBS": {
    file: "/marks/excellusbcbs-com.svg",
    sourceUrl: "https://www.excellusbcbs.com/",
    imageUrl:
      "https://www.excellusbcbs.com/o/excellus-bcbs-theme/images/color_schemes/excellus/logo.svg",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "Extra Space Storage": {
    file: "/marks/extraspace-com.svg",
    sourceUrl: "https://www.extraspace.com/",
    imageUrl:
      "https://images.ctfassets.net/fynvlmu126fq/3MhRypLbWA7WwzbBFCK9R3/0f9861a14e069072a5a0a165ee257ba0/ess-logo.svg",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  "FeedMore WNY": {
    file: "/marks/feedmorewny-org.webp",
    sourceUrl: "https://www.feedmorewny.org/",
    imageUrl:
      "https://www.feedmorewny.org/wp-content/uploads/2026/06/cropped-Untitled-design-39-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Filtration Group": {
    file: "/marks/filtrationgroup-com.webp",
    sourceUrl: "https://www.filtrationgroup.com/",
    imageUrl:
      "https://www.filtrationgroup.com/wp-content/uploads/2022/01/cropped-FGC_mark-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Founder Institute": {
    file: "/marks/fi-co.webp",
    sourceUrl: "https://fi.co/",
    imageUrl: "https://fi.co/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Founder Institute / Startup Founder 101": {
    file: "/marks/fi-co.webp",
    sourceUrl: "https://fi.co/",
    imageUrl: "https://fi.co/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Founders First Capital Partners": {
    file: "/marks/foundersfirstcapitalpartners-com.webp",
    sourceUrl: "https://foundersfirstcapitalpartners.com/",
    imageUrl:
      "https://foundersfirstcapitalpartners.com/assets/images/favicons/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "FuzeHub / NYSTAR": {
    file: "/marks/fuzehub-com.webp",
    sourceUrl: "https://fuzehub.com/",
    imageUrl:
      "https://fuzehub.com/wp-content/uploads/2021/07/cropped-fuzehub-favicon-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Gateway Longview": {
    file: "/marks/gateway-longview-org.webp",
    sourceUrl: "https://www.gateway-longview.org/",
    imageUrl:
      "https://static.wixstatic.com/media/d2374f_111f6be2ae2b46d6938506e80953af4e%7Emv2.png/v1/fill/w_180%2Ch_180%2Clg_1%2Cusm_0.66_1.00_0.01/d2374f_111f6be2ae2b46d6938506e80953af4e%7Emv2.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Graham Corporation": {
    file: "/marks/graham-mfg-com.webp",
    sourceUrl: "https://graham-mfg.com/",
    imageUrl:
      "https://graham-mfg.com/wp-content/uploads/2022/01/Graham-Logo.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Great Lakes Cheese": {
    file: "/marks/greatlakescheese-com.webp",
    sourceUrl: "https://www.greatlakescheese.com/",
    imageUrl:
      "https://www.greatlakescheese.com/wp-content/uploads/cropped-glc-favicon-300x300.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Greenlight Networks": {
    file: "/marks/greenlightnetworks-com.webp",
    sourceUrl: "https://www.greenlightnetworks.com/",
    imageUrl:
      "https://www.greenlightnetworks.com/wp-content/uploads/2022/12/cropped-G-Logo-Green-background-180x180.png?x90633",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  Guidesly: {
    file: "/marks/guidesly-com.webp",
    sourceUrl: "https://guidesly.com/",
    imageUrl: "https://guidesly.com/favicon/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Heritage Christian Services": {
    file: "/marks/heritagechristianservices-org.webp",
    sourceUrl: "https://heritagechristianservices.org/",
    imageUrl:
      "https://heritagechristianservices.org/wp-content/uploads/2022/12/cropped-Favicon-Heritage-512-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Hidden Level": {
    file: "/marks/hiddenlevel-com.webp",
    sourceUrl: "https://www.hiddenlevel.com/",
    imageUrl:
      "https://cdn.prod.website-files.com/66fb792788c588b422dd6257/670830051391747c6e93d8d2_favicon-256-updated.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  HoliMont: {
    file: "/marks/holimont-com.webp",
    sourceUrl: "https://holimont.com/",
    imageUrl:
      "https://holimont.com/wp-content/uploads/HoliMont-2021-brand-H-site-icon-300x300.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Independent Health": {
    file: "/marks/independenthealth-com.webp",
    sourceUrl: "https://www.independenthealth.com/",
    imageUrl:
      "https://www.independenthealth.com/content/dam/independenthealth/scripts/manifest/icon-512.png",
    kind: "manifest-icon",
    fetchedAt: "2026-12-01",
  },
  "InfoTech WNY": {
    file: "/marks/infotechwny-com.webp",
    sourceUrl: "https://infotechwny.com/",
    imageUrl: "https://infotechwny.com/images/design/InfoTechWNY_Logo.png",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "Insomnia Cookies": {
    file: "/marks/insomniacookies-com.webp",
    sourceUrl: "https://insomniacookies.com/",
    imageUrl: "https://insomniacookies.com/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  Jerry: {
    file: "/marks/jerry-ai.webp",
    sourceUrl: "https://jerry.ai/",
    imageUrl:
      "https://jerry.ai/wp-content/themes/wp-theme/assets/images/meta/app-icon-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Kaleida Health": {
    file: "/marks/kaleidahealth-org.webp",
    sourceUrl: "https://www.kaleidahealth.org/",
    imageUrl:
      "https://www.kaleidahealth.org/images/favicons/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Launch NY": {
    file: "/marks/launchny-org.webp",
    sourceUrl: "https://launchny.org/",
    imageUrl:
      "https://launchny.org/wp-content/uploads/2022/03/favicon-300x300.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Legal Aid Bureau of Buffalo": {
    file: "/marks/legalaidbuffalo-org.webp",
    sourceUrl: "https://legalaidbuffalo.org/",
    imageUrl:
      "https://legalaidbuffalo.org/wp-content/uploads/2026/07/cropped-Favicon-Edited-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Mattel / Fisher-Price": {
    file: "/marks/about-mattel-com.webp",
    sourceUrl: "https://about.mattel.com/",
    imageUrl: "https://about.mattel.com/assets/images/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Mean Guppy": {
    file: "/marks/meanguppy-com.webp",
    sourceUrl: "https://meanguppy.com/",
    imageUrl: "https://meanguppy.com/meanguppy.webp",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  Motive: {
    file: "/marks/gomotive-com.webp",
    sourceUrl: "https://gomotive.com/",
    imageUrl:
      "https://gomotive.com/wp-content/uploads/2022/04/Social-Share-Image.png",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  "Nexstar Media Group": {
    file: "/marks/nexstar-tv.webp",
    sourceUrl: "https://www.nexstar.tv/",
    imageUrl:
      "https://www.nexstar.tv/wp-content/uploads/2016/01/favicon-194x194.png?w=180",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Panera Bread": {
    file: "/marks/panerabread-com.webp",
    sourceUrl: "https://www.panerabread.com/en-us/home.html",
    imageUrl: "https://www.panerabread.com/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "People Inc.": {
    file: "/marks/people-inc-org.webp",
    sourceUrl: "https://www.people-inc.org/",
    imageUrl: "https://www.people-inc.org/img/logo.png",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "Perry's Ice Cream": {
    file: "/marks/perrysicecream-com.webp",
    sourceUrl: "https://www.perrysicecream.com/",
    imageUrl:
      "https://www.perrysicecream.com/wp-content/uploads/2015/10/Perrys-IC-Logo-tag-R.png",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  Reworld: {
    file: "/marks/reworldwaste-com.webp",
    sourceUrl: "https://www.reworldwaste.com/",
    imageUrl:
      "https://4944195.fs1.hubspotusercontent-na1.net/hubfs/4944195/Reworld/Logos/Reworld-Logo-2color-RGB-1.png",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  "Rochester Regional Health": {
    file: "/marks/rochesterregional-org.svg",
    sourceUrl: "https://www.rochesterregional.org/",
    imageUrl:
      "https://edge.sitecorecloud.io/rochesterred189-rrh4822-prodb67b-4284/media/project/rrh/rrh/components/header-logo/rrh-logo.svg?h=50&iar=0&w=200",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "Ryder System": {
    file: "/marks/ryder-com.webp",
    sourceUrl: "https://www.ryder.com/en-us",
    imageUrl: "https://www.ryder.com/assets/images/favicon.png",
    kind: "large-icon",
    fetchedAt: "2026-12-01",
  },
  Saputo: {
    file: "/marks/saputo-com.webp",
    sourceUrl: "https://www.saputo.com/",
    imageUrl:
      "https://www.saputo.com/-/media/ecosystem/divisions/corporate-services/sites/saputo-com/saputo-com-images/apple-icon-180x180-2.png?h=180&w=180&rev=95af095006554762bdf228ba6aa2c77f&hash=DD3FDE11ACE6EC16984807B7DB9E408E",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Seneca Buffalo Creek Casino / Seneca Gaming Corporation": {
    file: "/marks/senecacasinos-com.webp",
    sourceUrl: "https://senecacasinos.com/",
    imageUrl:
      "https://senecacasinos.com/assets/favicons/sgc/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Serendipity Labs": {
    file: "/marks/serendipitylabs-com.webp",
    sourceUrl: "https://serendipitylabs.com/",
    imageUrl:
      "https://serendipitylabs.com/wp-content/uploads/SL_logo_tag_RGB.png",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  "Southern Tier Brewing": {
    file: "/marks/stbcbeer-com.webp",
    sourceUrl: "https://stbcbeer.com/",
    imageUrl: "https://stbcbeer.com/wp-content/uploads/2019/10/logo.png",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  StaffBuffalo: {
    file: "/marks/staffbuffalo-com.webp",
    sourceUrl: "https://staffbuffalo.com/",
    imageUrl:
      "https://images.squarespace-cdn.com/content/v1/62ee79773bb10e6b18694676/de8e0e1b-47fe-4a3b-8683-9ed7c2e2a7e3/StaffBuffalo-Logo-transparent.png?format=1500w",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "SUNY Erie Community College": {
    file: "/marks/ecc-edu.webp",
    sourceUrl: "https://www.ecc.edu/",
    imageUrl:
      "https://www.ecc.edu/_resources/assets/img/logos/suny-erie-header-logo.png",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  Takeform: {
    file: "/marks/takeform-net.webp",
    sourceUrl: "https://www.takeform.net/",
    imageUrl: "https://www.takeform.net/favicons/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  Tapecon: {
    file: "/marks/tapecon-com.webp",
    sourceUrl: "https://www.tapecon.com/",
    imageUrl: "https://www.tapecon.com/hubfs/Logos/Tapecon.png",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  Target: {
    file: "/marks/target-com.webp",
    sourceUrl: "https://www.target.com/",
    imageUrl:
      "https://assets.targetimg1.com/static/images/apple-touch-icon-precomposed.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  TechBuffalo: {
    file: "/marks/techbuffalo-org.webp",
    sourceUrl: "https://www.techbuffalo.org/",
    imageUrl:
      "https://www.techbuffalo.org/wp-content/uploads/2020/07/techbuffalo-logo-blue.png",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "The Bonadio Group": {
    file: "/marks/bonadio-com.webp",
    sourceUrl: "https://www.bonadio.com/",
    imageUrl:
      "https://www.bonadio.com/nitropack_static/CetjWHHBgfdSDWnDPKJlPQoXknTrVZBq/assets/images/optimized/rev-7374bc0/www.bonadio.com/wp-content/uploads/cropped-tbg_ampersand-1-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "The J.M. Smucker Co.": {
    file: "/marks/jmsmucker-com.webp",
    sourceUrl: "https://www.jmsmucker.com/",
    imageUrl: "https://www.jmsmucker.com/assets/jmsmucker/logos/JMS.png",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "Tops Friendly Markets": {
    file: "/marks/topsmarkets-com.webp",
    sourceUrl: "https://www.topsmarkets.com/",
    imageUrl:
      "https://tops-graphics-origin.s3-us-west-2.amazonaws.com/G_Headings/Tops_logo_hires.png",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  Travelers: {
    file: "/marks/travelers-com.svg",
    sourceUrl: "https://www.travelers.com/",
    imageUrl:
      "https://www.travelers.com/ClientResources/tds-icons/assets/icons/logos/svg/trv-logo-2color-small.svg",
    kind: "jsonld-logo",
    fetchedAt: "2026-12-01",
  },
  "Tronconi Segarra & Associates": {
    file: "/marks/tronconisegarra-com.webp",
    sourceUrl: "https://tronconisegarra.com/",
    imageUrl:
      "https://tronconisegarra.com/wp-content/uploads/2026/11/cropped-favicon-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "United Way of Buffalo & Erie County": {
    file: "/marks/uwbec-org.webp",
    sourceUrl: "https://www.uwbec.org/",
    imageUrl:
      "https://www.uwbec.org/wp-content/themes/uwbec/assets/images/branding/logo.svg",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "US Foods": {
    file: "/marks/usfoods-com.webp",
    sourceUrl: "https://www.usfoods.com/",
    imageUrl:
      "https://www.usfoods.com/etc.clientlibs/www/clientlibs/clientlib-site/resources/apple-touch-icon-180x180.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Vohra Physicians": {
    file: "/marks/vohrawoundcare-com.webp",
    sourceUrl: "https://vohrawoundcare.com/",
    imageUrl:
      "https://cdn.vohraphysicians.com/content/uploads/2020/11/10141414/cropped-Untitled-1-Recovered-180x180.jpg",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Wegmans Food Markets": {
    file: "/marks/wegmans-com.webp",
    sourceUrl: "https://www.wegmans.com/",
    imageUrl: "https://www.wegmans.com/favicons/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  "Western New York Law Center": {
    file: "/marks/wnylc-com.webp",
    sourceUrl: "https://www.wnylc.com/",
    imageUrl:
      "https://images.squarespace-cdn.com/content/v1/67d5f19f42cdf803b5ff462b/247fbcdd-2438-4366-a140-7eef923f3e4b/WNYLC_LOGO_COLOR.png?format=1500w",
    kind: "page-logo",
    fetchedAt: "2026-12-01",
  },
  "WKBW-TV / Scripps": {
    file: "/marks/wkbw-com.webp",
    sourceUrl: "https://www.wkbw.com/",
    imageUrl: "https://www.wkbw.com/apple-touch-icon.png",
    kind: "apple-touch-icon",
    fetchedAt: "2026-12-01",
  },
  WNY48: {
    file: "/marks/wny48-com.svg",
    sourceUrl: "https://wny48.com/",
    imageUrl: "https://wny48.com/favicon.svg",
    kind: "svg-icon",
    fetchedAt: "2026-12-01",
  },
} as const satisfies Readonly<Record<string, OrganizationMarkEntry>>;
