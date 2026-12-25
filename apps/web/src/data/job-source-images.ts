// Generated once (12/10) by cache-job-source-images.mjs from the wave-3 source
// registry; the script and its inputs were removed 12/11 and live in git history.
// Remote images are cached for same-origin delivery only. This preserves provenance;
// it does not claim a license, ownership, endorsement, or continuing availability.
// Excluded and failed candidates remain in the dated source audit.
// The name, sha256 and bytes are the file's as captured; scripts/fit-images.ts has
// since shrunk the large ones in place, and the captured files are in git history.

type JobSourceImageRecommendation = "usable-contextually" | "logo-only";
type JobSourceImageFormat = "png" | "jpeg" | "webp" | "gif" | "ico";

interface JobSourceImageManifestEntry {
  sourceId: string;
  org: string;
  organization: string;
  localPath: string;
  originalUrl: string;
  imageSourceUrl: string;
  finalUrl: string;
  kind: string;
  recommendation: JobSourceImageRecommendation;
  contentType: string;
  format: JobSourceImageFormat;
  sha256: string;
  bytes: number;
  capturedAt: string;
  directPublisherRelationship: string;
  uncertainty: string;
}

export const JOB_SOURCE_IMAGES = [
  {
    sourceId: "acv-auctions-www-acvauctions-com-careers-jobs-at-acv",
    org: "ACV Auctions",
    organization: "ACV Auctions",
    localPath:
      "/jobs/sources/c74e3bc09b85c5e49a63d62f6eab7d072cfca8d15121743c520f0aecfff33870.png",
    originalUrl:
      "https://cdn.prod.website-files.com/622762ff70941ce65ae7d712/622762ff70941c4a77e7d745_favicon.png",
    imageSourceUrl: "https://www.acvauctions.com/careers/overview",
    finalUrl:
      "https://cdn.prod.website-files.com/622762ff70941ce65ae7d712/622762ff70941c4a77e7d745_favicon.png",
    kind: "favicon",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "c74e3bc09b85c5e49a63d62f6eab7d072cfca8d15121743c520f0aecfff33870",
    bytes: 450,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Webflow favicon",
    uncertainty: "Very low-resolution favicon.",
  },
  {
    sourceId:
      "amherst-central-school-district-amherstschools-recruitfront-com-jobopportunities",
    org: "Amherst Central School District",
    organization: "Amherst Central School District",
    localPath:
      "/jobs/sources/bf1249a429efa8958c81b92f6fe3b0f62bd89207074bdba15a4c483390747842.ico",
    originalUrl:
      "https://resources.finalsite.net/images/v1707403367/amherstschoolsorg/kv7oxp3ukvpumt9j6dwj/favicon.ico",
    imageSourceUrl:
      "https://www.amherstschools.org/departments/human-resources",
    finalUrl:
      "https://resources.finalsite.net/images/v1707403367/amherstschoolsorg/kv7oxp3ukvpumt9j6dwj/favicon.ico",
    kind: "district-favicon",
    recommendation: "logo-only",
    contentType: "image/x-icon",
    format: "ico",
    sha256: "bf1249a429efa8958c81b92f6fe3b0f62bd89207074bdba15a4c483390747842",
    bytes: 15406,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Finalsite CDN favicon",
    uncertainty: "ICO dimensions were not retrievable.",
  },
  {
    sourceId: "audacy-buffalo-wben-930-audacyinc-com-careers",
    org: "Audacy Buffalo / WBEN 930",
    organization: "Audacy Buffalo / WBEN 930",
    localPath:
      "/jobs/sources/fe06c399a1ababb5a63e998a69825141bbb391217c470128c444e9359fbd16db.jpg",
    originalUrl: "https://assets.rbl.ms/65577220/origin.jpg",
    imageSourceUrl: "https://www.audacy.com/wben",
    finalUrl: "https://assets.rbl.ms/65577220/origin.jpg",
    kind: "station-logo",
    recommendation: "logo-only",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "fe06c399a1ababb5a63e998a69825141bbb391217c470128c444e9359fbd16db",
    bytes: 71838,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "First-party station page asset via Audacy rbl.ms CDN",
    uncertainty:
      "Square station mark; suitable as a logo tile, not a wide hero.",
  },
  {
    sourceId: "bestself-behavioral-health-bestselfwny-e3applicants-com-careers",
    org: "BestSelf Behavioral Health",
    organization: "BestSelf Behavioral Health",
    localPath:
      "/jobs/sources/17f23634ec589bd6de945948991d1976b7bf6fffb5df923acfbe797305566ab3.png",
    originalUrl: "https://content.datis.com/e3/images/mastheads/bsf.png",
    imageSourceUrl: "https://bestselfwny.e3applicants.com/careers/",
    finalUrl: "https://content.datis.com/e3/images/mastheads/bsf.png",
    kind: "careers-masthead",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "17f23634ec589bd6de945948991d1976b7bf6fffb5df923acfbe797305566ab3",
    bytes: 7153,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party DATIS careers masthead",
    uncertainty:
      "Very small wordmark/masthead; not enough resolution for a hero.",
  },
  {
    sourceId: "brylin-hospital-www-brylin-com-openings",
    org: "BryLin Hospital",
    organization: "BryLin Hospital",
    localPath:
      "/jobs/sources/901ade844e9760eafdf56447944913f813418645a8f92306eee5ab58557006c7.jpg",
    originalUrl:
      "https://www.brylin.com/wp-content/uploads/2025/06/Join-Our-Team.Paycom.jpg",
    imageSourceUrl: "https://www.brylin.com/openings/",
    finalUrl:
      "https://www.brylin.com/wp-content/uploads/2025/06/Join-Our-Team.Paycom.jpg",
    kind: "career-hiring-tile",
    recommendation: "usable-contextually",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "901ade844e9760eafdf56447944913f813418645a8f92306eee5ab58557006c7",
    bytes: 47904,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party BryLin/Paycom careers image",
    uncertainty:
      "Explicit hiring tile is suitable for a contextual careers card.",
  },
  {
    sourceId: "buffalo-akg-art-museum-buffaloakg-org-join-our-team-jobs",
    org: "Buffalo AKG Art Museum",
    organization: "Buffalo AKG Art Museum",
    localPath:
      "/jobs/sources/1480282e6d23c5d5f6f86964dd9e80adf6d6af50a3fc6fa265ed83652f29e281.png",
    originalUrl:
      "https://buffaloakg.org/themes/custom/albrightknox/favicons/apple-touch-icon.png",
    imageSourceUrl: "https://buffaloakg.org/join-our-team/jobs",
    finalUrl:
      "https://buffaloakg.org/themes/custom/albrightknox/favicons/apple-touch-icon.png",
    kind: "site-icon",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "1480282e6d23c5d5f6f86964dd9e80adf6d6af50a3fc6fa265ed83652f29e281",
    bytes: 2683,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party museum favicon/Apple touch icon",
    uncertainty: "Small square icon; use as logo only.",
  },
  {
    sourceId:
      "buffalo-medical-group-www-buffalomedicalgroup-com-about-bmg-careers",
    org: "Buffalo Medical Group",
    organization: "Buffalo Medical Group",
    localPath:
      "/jobs/sources/c62ed5e37a0d98fa06134c00ba9f68759031b72e0ec9f6873f1ab3626a51426f.jpg",
    originalUrl:
      "https://www.buffalomedicalgroup.com/wp-content/themes/BMG/images/logo.jpg",
    imageSourceUrl: "https://www.buffalomedicalgroup.com/about-bmg/careers/",
    finalUrl:
      "https://www.buffalomedicalgroup.com/wp-content/themes/BMG/images/logo.jpg",
    kind: "wordmark",
    recommendation: "logo-only",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "c62ed5e37a0d98fa06134c00ba9f68759031b72e0ec9f6873f1ab3626a51426f",
    bytes: 4916,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "First-party Buffalo Medical Group website asset",
    uncertainty: "Small wide wordmark; use as logo.",
  },
  {
    sourceId:
      "buffalo-public-schools-buffaloschools-applicantstack-com-x-openings",
    org: "Buffalo Public Schools",
    organization: "Buffalo Public Schools",
    localPath:
      "/jobs/sources/b694a8ffb5cc0f6e59418d087da61a970b625a46659a5c6bbfb239a9c11d83c2.png",
    originalUrl:
      "https://cmsv2-assets.apptegy.net/uploads/21757/logo/24571/Buffalo_logo.png",
    imageSourceUrl:
      "https://www.buffaloschools.org/o/dept-human-resources/page/careers",
    finalUrl:
      "https://cmsv2-assets.apptegy.net/uploads/21757/logo/24571/Buffalo_logo.png",
    kind: "district-logo",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "b694a8ffb5cc0f6e59418d087da61a970b625a46659a5c6bbfb239a9c11d83c2",
    bytes: 1664006,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Apptegy district asset",
    uncertainty: "Large square organization mark; use as logo.",
  },
  {
    sourceId: "buffalo-riverworks-buffaloriverworks-com-about-employment",
    org: "Buffalo RiverWorks",
    organization: "Buffalo RiverWorks",
    localPath:
      "/jobs/sources/ab476635258fbf1e89b536dabcfd90d44d63b1c80aa4dae2429b8e3750b63fde.webp",
    originalUrl:
      "https://buffaloriverworks.com/wp-content/uploads/2022/07/RiverWorks-Logo.png",
    imageSourceUrl: "https://buffaloriverworks.com/about/employment/",
    finalUrl:
      "https://buffaloriverworks.com/wp-content/uploads/2022/07/RiverWorks-Logo.png",
    kind: "logo",
    recommendation: "logo-only",
    contentType: "image/webp",
    format: "webp",
    sha256: "ab476635258fbf1e89b536dabcfd90d44d63b1c80aa4dae2429b8e3750b63fde",
    bytes: 22018,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party RiverWorks website asset",
    uncertainty: "Logo artwork; no evidence it is a hero image.",
  },
  {
    sourceId:
      "burchfield-penney-art-center-burchfieldpenney-org-about-jobs-and-internships",
    org: "Burchfield Penney Art Center",
    organization: "Burchfield Penney Art Center",
    localPath:
      "/jobs/sources/ecdeaa3131aad41f52eac70c538424ddf13598130d0b96fe54e89ca52943ed60.png",
    originalUrl:
      "https://burchfieldpenney.org/assets/icons/apple-touch-icon.png",
    imageSourceUrl: "https://burchfieldpenney.org/about/jobs-and-internships/",
    finalUrl: "https://burchfieldpenney.org/assets/icons/apple-touch-icon.png",
    kind: "site-icon",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "ecdeaa3131aad41f52eac70c538424ddf13598130d0b96fe54e89ca52943ed60",
    bytes: 1654,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party art-center Apple touch icon",
    uncertainty: "Small square icon; use as logo only.",
  },
  {
    sourceId: "catholic-health-www-chsbuffalo-org-careers",
    org: "Catholic Health",
    organization: "Catholic Health",
    localPath:
      "/jobs/sources/a5544ac8cc1b87d1a538453ba6a48821b7f390cc9e397c9f253d84b284434c68.jpg",
    originalUrl:
      "https://www.chsbuffalo.org/wp-content/uploads/2025/04/ch-meta-2.jpg",
    imageSourceUrl: "https://www.chsbuffalo.org/careers/",
    finalUrl:
      "https://www.chsbuffalo.org/wp-content/uploads/2025/04/ch-meta-2.jpg",
    kind: "social-hero",
    recommendation: "usable-contextually",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "a5544ac8cc1b87d1a538453ba6a48821b7f390cc9e397c9f253d84b284434c68",
    bytes: 49189,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "First-party Catholic Health website/social image",
    uncertainty: "High-resolution official social/hero image.",
  },
  {
    sourceId: "chautauqua-institution-www-chq-org-employment",
    org: "Chautauqua Institution",
    organization: "Chautauqua Institution",
    localPath:
      "/jobs/sources/2e5927e1c63061c16f4828749772170b981c3ebae3586744edd02f42a6ae5fb8.jpg",
    originalUrl:
      "https://www.chq.org/wp-content/uploads/2024/11/Web-Banners_Employment_112024-scaled.jpg",
    imageSourceUrl: "https://www.chq.org/employment/",
    finalUrl:
      "https://www.chq.org/wp-content/uploads/2024/11/Web-Banners_Employment_112024-scaled.jpg",
    kind: "employment-banner",
    recommendation: "usable-contextually",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "2e5927e1c63061c16f4828749772170b981c3ebae3586744edd02f42a6ae5fb8",
    bytes: 142235,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Chautauqua employment banner",
    uncertainty: "Wide employment banner supports contextual use.",
  },
  {
    sourceId: "community-health-center-of-buffalo-chcb-net-careers",
    org: "Community Health Center of Buffalo",
    organization: "Community Health Center of Buffalo",
    localPath:
      "/jobs/sources/38ab8ec4960fce7e660cb08e77036532d062486fe5d502fc8648c646f2ea3968.jpg",
    originalUrl: "https://chcb.net/wp-content/uploads/2024/12/chcb_careers.jpg",
    imageSourceUrl: "https://chcb.net/careers/",
    finalUrl: "https://chcb.net/wp-content/uploads/2024/12/chcb_careers.jpg",
    kind: "career-photo",
    recommendation: "usable-contextually",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "38ab8ec4960fce7e660cb08e77036532d062486fe5d502fc8648c646f2ea3968",
    bytes: 147245,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party CHCB careers page image",
    uncertainty: "Careers image with contextual use.",
  },
  {
    sourceId:
      "delaware-north-patina-group-careers-delawarenorth-com-buffalo-jobs",
    org: "Delaware North / Patina Group",
    organization: "Delaware North / Patina Group",
    localPath:
      "/jobs/sources/1433ed8b25069716c2b80d78a6aa9e5799784e242f07fdc12ba6432d3d132569.png",
    originalUrl:
      "https://cdn-static.findly.com/wp-content/uploads/sites/3400/2024/08/30110413/shareDN.png",
    imageSourceUrl: "https://careers.delawarenorth.com/buffalo-jobs/",
    finalUrl:
      "https://cdn-static.findly.com/wp-content/uploads/sites/3400/2024/08/30110413/shareDN.png",
    kind: "corporate-logo",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "1433ed8b25069716c2b80d78a6aa9e5799784e242f07fdc12ba6432d3d132569",
    bytes: 4656,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party careers CMS/CDN (Findly) asset",
    uncertainty: "Square employer mark; use as logo only.",
  },
  {
    sourceId: "erie-1-boces-e1boces-recruitfront-com-jobopportunities",
    org: "Erie 1 BOCES",
    organization: "Erie 1 BOCES",
    localPath:
      "/jobs/sources/0ca56472f9f94e585c770b5590067c02ee0035a670959e9964212b90d177f5b2.ico",
    originalUrl:
      "https://resources.finalsite.net/images/v1736173378/e1borg/lv3bhys6pbbwkur0254o/favicon.ico",
    imageSourceUrl: "https://www.e1b.org/about-us/employment",
    finalUrl:
      "https://resources.finalsite.net/images/v1736173378/e1borg/lv3bhys6pbbwkur0254o/favicon.ico",
    kind: "district-favicon",
    recommendation: "logo-only",
    contentType: "image/x-icon",
    format: "ico",
    sha256: "0ca56472f9f94e585c770b5590067c02ee0035a670959e9964212b90d177f5b2",
    bytes: 15406,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Finalsite CDN favicon",
    uncertainty: "ICO dimensions were not retrievable.",
  },
  {
    sourceId:
      "erie-2-chautauqua-cattaraugus-boces-e2ccb-recruitfront-com-jobopportunities",
    org: "Erie 2-Chautauqua-Cattaraugus BOCES",
    organization: "Erie 2-Chautauqua-Cattaraugus BOCES",
    localPath:
      "/jobs/sources/1b504a4fa60eff16dca17231b4bd41081393d3c29a6cf18de15d45063c684f81.png",
    originalUrl:
      "https://www.e2ccb.org/wp-content/uploads/2024/09/cropped-E2CCB-Flat-Social-Logo-192x192.png",
    imageSourceUrl:
      "https://www.e2ccb.org/services/administrative/human-resources/employment-opportunities/",
    finalUrl:
      "https://www.e2ccb.org/wp-content/uploads/2024/09/cropped-E2CCB-Flat-Social-Logo-192x192.png",
    kind: "district-logo",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "1b504a4fa60eff16dca17231b4bd41081393d3c29a6cf18de15d45063c684f81",
    bytes: 12735,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Erie 2 BOCES WordPress asset",
    uncertainty: "Square organization mark; use as logo.",
  },
  {
    sourceId:
      "express-employment-professionals-buffalo-www-expresspros-com-us-new-york-buffalo-search-jobs",
    org: "Express Employment Professionals (Buffalo)",
    organization: "Express Employment Professionals (Buffalo)",
    localPath:
      "/jobs/sources/0ddfcec9922434c0f0992ac59e21ece6d9476274ee4b76226a1bf1c95b04b0d5.png",
    originalUrl:
      "https://express.cloud.prod.iapps.com/Image%20Library/content-images/Favicons/favicon-eep.png",
    imageSourceUrl: "https://www.expresspros.com/us-new-york-buffalo",
    finalUrl:
      "https://express.cloud.prod.iapps.com/Image%20Library/content-images/Favicons/favicon-eep.png",
    kind: "favicon",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "0ddfcec9922434c0f0992ac59e21ece6d9476274ee4b76226a1bf1c95b04b0d5",
    bytes: 2270,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Express CDN favicon",
    uncertainty: "Small square icon; use as logo.",
  },
  {
    sourceId: "feedmore-wny-www-feedmorewny-org-careers",
    org: "FeedMore WNY",
    organization: "FeedMore WNY",
    localPath:
      "/jobs/sources/dfa72abcdf7150a6624ae7d62ad82b6c6d454b088d4d25b28da299612c1d68e3.jpg",
    originalUrl:
      "https://www.feedmorewny.org/wp-content/uploads/2020/09/website-link-preview-1-scaled.jpg",
    imageSourceUrl: "https://www.feedmorewny.org/careers/",
    finalUrl:
      "https://www.feedmorewny.org/wp-content/uploads/2020/09/website-link-preview-1-scaled.jpg",
    kind: "social-hero",
    recommendation: "usable-contextually",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "dfa72abcdf7150a6624ae7d62ad82b6c6d454b088d4d25b28da299612c1d68e3",
    bytes: 162518,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "First-party FeedMore WNY website/social image",
    uncertainty: "Wide official social/hero image supports contextual use.",
  },
  {
    sourceId:
      "highmark-health-highmark-inc-careers-highmarkhealth-org-brands-highmark-inc",
    org: "Highmark Health / Highmark Inc.",
    organization: "Highmark Health / Highmark Inc.",
    localPath:
      "/jobs/sources/8a7d4368ed85440cbec57b912479163224595368161f601af43a730fa823936c.jpg",
    originalUrl:
      "https://d25zu39ynyitwy.cloudfront.net/oms/915/image/2024/12/Q86YM_hm-logo-color/hm-logo-color.jpg",
    imageSourceUrl: "https://careers.highmarkhealth.org/brands/highmark-inc",
    finalUrl:
      "https://d25zu39ynyitwy.cloudfront.net/oms/915/image/2024/12/Q86YM_hm-logo-color/hm-logo-color.jpg",
    kind: "corporate-logo",
    recommendation: "logo-only",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "8a7d4368ed85440cbec57b912479163224595368161f601af43a730fa823936c",
    bytes: 37829,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party careers CloudFront asset",
    uncertainty: "Logo on white space; use as logo.",
  },
  {
    sourceId: "hodgson-russ-llp-www-hodgsonruss-com-careers-attorneys",
    org: "Hodgson Russ LLP",
    organization: "Hodgson Russ LLP",
    localPath:
      "/jobs/sources/d450664a7eea8307d200e5e26e1e4b79987f18675d233c9e94db632f88d2957f.ico",
    originalUrl: "https://www.hodgsonruss.com/favicon.ico",
    imageSourceUrl: "https://www.hodgsonruss.com/careers/attorneys",
    finalUrl: "https://www.hodgsonruss.com/favicon.ico",
    kind: "firm-favicon",
    recommendation: "logo-only",
    contentType: "image/x-icon",
    format: "ico",
    sha256: "d450664a7eea8307d200e5e26e1e4b79987f18675d233c9e94db632f88d2957f",
    bytes: 4662,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Hodgson Russ favicon",
    uncertainty: "ICO dimensions were not retrievable.",
  },
  {
    sourceId:
      "horizon-health-services-www-horizonhealthservices-org-career-opportunities",
    org: "Horizon Health Services",
    organization: "Horizon Health Services",
    localPath:
      "/jobs/sources/617641ac5df075b76e9523572ae30e422a91a46be71e37bbf48e267b5a5688e7.png",
    originalUrl:
      "https://irp.cdn-website.com/caa096a5/dms3rep/multi/opt/HH_Horizon-Health-Making-A-Difference_Logo_v1-1973e475-1920w.png",
    imageSourceUrl:
      "https://www.horizonhealthservices.org/career-opportunities",
    finalUrl:
      "https://irp.cdn-website.com/caa096a5/dms3rep/multi/opt/HH_Horizon-Health-Making-A-Difference_Logo_v1-1973e475-1920w.png",
    kind: "brand-logo-graphic",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "617641ac5df075b76e9523572ae30e422a91a46be71e37bbf48e267b5a5688e7",
    bytes: 67974,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Horizon website CDN asset",
    uncertainty: "Wide logo graphic, not a scene/hero image.",
  },
  {
    sourceId: "independent-health-www-independenthealth-com-about-careers",
    org: "Independent Health",
    organization: "Independent Health",
    localPath:
      "/jobs/sources/0cee913debd63f41c7eb2bede103c6370693979d42aff668494cd0eda955062f.ico",
    originalUrl: "https://www.independenthealth.com/favicon.ico",
    imageSourceUrl: "https://www.independenthealth.com/about/careers",
    finalUrl: "https://www.independenthealth.com/favicon.ico",
    kind: "corporate-favicon",
    recommendation: "logo-only",
    contentType: "image/x-icon",
    format: "ico",
    sha256: "0cee913debd63f41c7eb2bede103c6370693979d42aff668494cd0eda955062f",
    bytes: 4286,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Independent Health favicon",
    uncertainty: "ICO dimensions were not retrievable.",
  },
  {
    sourceId: "jericho-road-community-health-center-jrchc-org-careers",
    org: "Jericho Road Community Health Center",
    organization: "Jericho Road Community Health Center",
    localPath:
      "/jobs/sources/952e3fce47cc5bbd9c92760004cbbf0e745af8ff95aff717b6aaea52460f6009.jpg",
    originalUrl:
      "https://jrchc.org/wp-content/uploads/2023/08/Eastside39-scaled.jpg",
    imageSourceUrl: "https://jrchc.org/careers/",
    finalUrl:
      "https://jrchc.org/wp-content/uploads/2023/08/Eastside39-scaled.jpg",
    kind: "facility-community-photo",
    recommendation: "usable-contextually",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "952e3fce47cc5bbd9c92760004cbbf0e745af8ff95aff717b6aaea52460f6009",
    bytes: 431857,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Jericho Road website image",
    uncertainty:
      "Facility/community photograph is suitable for a contextual card.",
  },
  {
    sourceId:
      "kenmore-town-of-tonawanda-ufsd-ktufsd-recruitfront-com-jobopportunities",
    org: "Kenmore-Town of Tonawanda UFSD",
    organization: "Kenmore-Town of Tonawanda UFSD",
    localPath:
      "/jobs/sources/cfe1fde25c8ceb7fa6a871b406f7d285d10f8378d3307c44dfa462bf2977e52d.png",
    originalUrl:
      "https://resources.finalsite.net/images/v1741253403/ktufsdorg/l0httgnfgz9j94wwtjyz/Kenmore-TownofTonawandaUFSDPrimaryThumbnailImage.png",
    imageSourceUrl: "https://www.ktufsd.org/human-resources/job-opportunities",
    finalUrl:
      "https://resources.finalsite.net/images/v1741253403/ktufsdorg/l0httgnfgz9j94wwtjyz/Kenmore-TownofTonawandaUFSDPrimaryThumbnailImage.png",
    kind: "district-thumbnail",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "cfe1fde25c8ceb7fa6a871b406f7d285d10f8378d3307c44dfa462bf2977e52d",
    bytes: 20109,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "First-party Finalsite primary thumbnail asset",
    uncertainty: "Organization thumbnail/mark; use as logo.",
  },
  {
    sourceId: "keybank-www-key-com-about-careers-html",
    org: "KeyBank",
    organization: "KeyBank",
    localPath:
      "/jobs/sources/c5d356d244ba9961864f3ecf4d3f52949d0be961926d6a36066a49312aa556ab.ico",
    originalUrl: "https://www.key.com/favicon.ico",
    imageSourceUrl: "https://www.key.com/about/careers.html",
    finalUrl: "https://www.key.com/favicon.ico",
    kind: "corporate-favicon",
    recommendation: "logo-only",
    contentType: "image/vnd.microsoft.icon",
    format: "ico",
    sha256: "c5d356d244ba9961864f3ecf4d3f52949d0be961926d6a36066a49312aa556ab",
    bytes: 14462,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party KeyBank favicon",
    uncertainty: "ICO dimensions were not retrievable.",
  },
  {
    sourceId:
      "lloyd-taco-trucks-taco-factory-and-catering-whereslloyd-com-careers",
    org: "lloyd Taco Trucks, Taco Factory, and Catering",
    organization: "lloyd Taco Trucks, Taco Factory, and Catering",
    localPath:
      "/jobs/sources/c7e6ea769406db80ddf0403c377b1c46c896961e13455598bda369f2af7c209e.webp",
    originalUrl:
      "https://whereslloyd.com/wp-content/uploads/cropped-lloyd-burrito_favicon-192x192.png",
    imageSourceUrl: "https://whereslloyd.com/careers/",
    finalUrl:
      "https://whereslloyd.com/wp-content/uploads/cropped-lloyd-burrito_favicon-192x192.png",
    kind: "restaurant-favicon",
    recommendation: "logo-only",
    contentType: "image/webp",
    format: "webp",
    sha256: "c7e6ea769406db80ddf0403c377b1c46c896961e13455598bda369f2af7c209e",
    bytes: 4410,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party WordPress favicon",
    uncertainty: "Small square icon; use as logo.",
  },
  {
    sourceId:
      "mattel-fisher-price-jobs-mattel-com-en-search-jobs-east-20aurora",
    org: "Mattel / Fisher-Price",
    organization: "Mattel / Fisher-Price",
    localPath:
      "/jobs/sources/10689237c385802a8e521e0c2fe0c3867a1757d17263f12bdccc418c6058fd38.png",
    originalUrl:
      "https://tbcdn.talentbrew.com/company/2015/v1_0/img/logo-mattel.png",
    imageSourceUrl: "https://jobs.mattel.com/en/search_jobs/East%20Aurora",
    finalUrl:
      "https://tbcdn.talentbrew.com/company/2015/v1_0/img/logo-mattel.png",
    kind: "corporate-favicon",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "10689237c385802a8e521e0c2fe0c3867a1757d17263f12bdccc418c6058fd38",
    bytes: 2588,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party TalentBrew careers asset",
    uncertainty: "Very low-resolution square mark.",
  },
  {
    sourceId: "moog-www-moog-com-content-sites-global-en-careers-html",
    org: "Moog",
    organization: "Moog",
    localPath:
      "/jobs/sources/d391025471e7c4f73afcc58693c669c114118febc86a6b9c7892338b32a93e9f.ico",
    originalUrl:
      "https://www.moog.com/etc.clientlibs/moog/clientlibs/moog.all-components/resources/images/favicon.ico",
    imageSourceUrl: "https://www.moog.com/content/sites/global/en/careers.html",
    finalUrl:
      "https://www.moog.com/etc.clientlibs/moog/clientlibs/moog.all-components/resources/images/favicon.ico",
    kind: "corporate-favicon",
    recommendation: "logo-only",
    contentType: "image/vnd.microsoft.icon",
    format: "ico",
    sha256: "d391025471e7c4f73afcc58693c669c114118febc86a6b9c7892338b32a93e9f",
    bytes: 9662,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Moog favicon",
    uncertainty: "ICO dimensions were not retrievable.",
  },
  {
    sourceId: "niagara-falls-memorial-medical-center-careers-nfmmc-org-open",
    org: "Niagara Falls Memorial Medical Center",
    organization: "Niagara Falls Memorial Medical Center",
    localPath:
      "/jobs/sources/457fabe6255edd0e122f401fb35357efec014fdf2e53bb97c7d3549ce3f27417.jpg",
    originalUrl:
      "https://careers.nfmmc.org/wp-content/uploads/2020/11/our-hospital-about-us.jpg",
    imageSourceUrl: "https://careers.nfmmc.org/open/",
    finalUrl:
      "https://careers.nfmmc.org/wp-content/uploads/2020/11/our-hospital-about-us.jpg",
    kind: "facility-photo",
    recommendation: "usable-contextually",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "457fabe6255edd0e122f401fb35357efec014fdf2e53bb97c7d3549ce3f27417",
    bytes: 159053,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party hospital careers/about image",
    uncertainty:
      "Wide hospital image is suitable for a contextual careers card/hero.",
  },
  {
    sourceId:
      "orleans-niagara-boces-www-applitrack-com-onboces-onlineapp-jobpostings-output-asp",
    org: "Orleans/Niagara BOCES",
    organization: "Orleans/Niagara BOCES",
    localPath:
      "/jobs/sources/6c5f302cb9c700029aa7f00db980a6fe8ee73aca99da3eed8286f33b25ec8a9f.png",
    originalUrl:
      "https://cmsv2-assets.apptegy.net/uploads/18546/logo/19762/Orleans_Niagara_BOCES_Logo.png",
    imageSourceUrl: "https://www.onboces.org/page/human-resources-office",
    finalUrl:
      "https://cmsv2-assets.apptegy.net/uploads/18546/logo/19762/Orleans_Niagara_BOCES_Logo.png",
    kind: "district-logo",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "6c5f302cb9c700029aa7f00db980a6fe8ee73aca99da3eed8286f33b25ec8a9f",
    bytes: 202082,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Apptegy district asset",
    uncertainty: "Organization mark; use as logo.",
  },
  {
    sourceId: "people-inc-www-people-inc-org-careers",
    org: "People Inc.",
    organization: "People Inc.",
    localPath:
      "/jobs/sources/e43f71c09e01a909d65da0770db9dd334daea7d5f467919490791ce6fab27b0d.png",
    originalUrl: "https://www.people-inc.org/careers/og-image.png",
    imageSourceUrl: "https://www.people-inc.org/careers/",
    finalUrl: "https://www.people-inc.org/careers/og-image.png",
    kind: "career-social-hero",
    recommendation: "usable-contextually",
    contentType: "image/png",
    format: "png",
    sha256: "e43f71c09e01a909d65da0770db9dd334daea7d5f467919490791ce6fab27b0d",
    bytes: 212046,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party People Inc. careers OG image",
    uncertainty: "Official careers/social image supports contextual use.",
  },
  {
    sourceId: "phillips-lytle-llp-phillipslytle-com-careers",
    org: "Phillips Lytle LLP",
    organization: "Phillips Lytle LLP",
    localPath:
      "/jobs/sources/a2f60a2ca2d2967f1e1aee9a744c0e5327b29c031d83ead73b4ca5ed76124ef0.png",
    originalUrl:
      "https://phillipslytle.com/wp-content/uploads/2023/02/phillips-lytle-logo.png",
    imageSourceUrl: "https://phillipslytle.com/careers/",
    finalUrl:
      "https://phillipslytle.com/wp-content/uploads/2023/02/phillips-lytle-logo.png",
    kind: "wordmark",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "a2f60a2ca2d2967f1e1aee9a744c0e5327b29c031d83ead73b4ca5ed76124ef0",
    bytes: 14426,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party firm website asset",
    uncertainty: "Wordmark; use as logo only.",
  },
  {
    sourceId:
      "planned-parenthood-of-central-and-western-new-york-recruiting-paylocity-com-recruiting-jobs-list-3291-planned-parenthood-of-central-and-western-new-york",
    org: "Planned Parenthood of Central & Western New York",
    organization: "Planned Parenthood of Central & Western New York",
    localPath:
      "/jobs/sources/77a41df2e76c6d74972ed763787e7df9ac02de4b489f977e2fe77f0c4157a71d.png",
    originalUrl:
      "https://recruiting.paylocity.com/Recruiting/Jobs/GetLogoFileById?logoFileStoreId=36059911&moduleId=3291",
    imageSourceUrl:
      "https://recruiting.paylocity.com/recruiting/jobs/List/3291/Planned-Parenthood-of-Central-and-Western-New-York",
    finalUrl:
      "https://recruiting.paylocity.com/Recruiting/Jobs/GetLogoFileById?logoFileStoreId=36059911&moduleId=3291",
    kind: "ats-logo",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "77a41df2e76c6d74972ed763787e7df9ac02de4b489f977e2fe77f0c4157a71d",
    bytes: 8798,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "Paylocity employer logo endpoint associated with official listing",
    uncertainty: "ATS-served employer mark; use as logo only.",
  },
  {
    sourceId:
      "remedy-intelligent-staffing-cheektowaga-buffalo-www-remedystaffing-com-locations-cheektowaga-ny",
    org: "Remedy Intelligent Staffing (Cheektowaga/Buffalo)",
    organization: "Remedy Intelligent Staffing (Cheektowaga/Buffalo)",
    localPath:
      "/jobs/sources/32e03ff52435a5f36b231a2999adc6b76ac64b30a2363c66b208ad7b08dd9cf7.jpg",
    originalUrl:
      "https://www.remedystaffing.com/wp-content/uploads/2023/04/remedy-logo-full-color-jpg.jpg",
    imageSourceUrl: "https://www.remedystaffing.com/locations/cheektowaga-ny/",
    finalUrl:
      "https://www.remedystaffing.com/wp-content/uploads/2023/04/remedy-logo-full-color-jpg.jpg",
    kind: "staffing-logo",
    recommendation: "logo-only",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "32e03ff52435a5f36b231a2999adc6b76ac64b30a2363c66b208ad7b08dd9cf7",
    bytes: 4455,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party staffing agency logo",
    uncertainty:
      "Staffing-agency wordmark; use as logo and label source as staffing.",
  },
  {
    sourceId: "rich-products-careers-rich-com",
    org: "Rich Products",
    organization: "Rich Products",
    localPath:
      "/jobs/sources/1660828355eab60aa45271274989e83eb9173b804af5b5e235692f943aaf06da.webp",
    originalUrl:
      "https://rmkcdn.successfactors.com/277b956c/af916e2b-b139-47b8-8a43-9.jpg",
    imageSourceUrl: "https://careers.rich.com/",
    finalUrl:
      "https://rmkcdn.successfactors.com/277b956c/af916e2b-b139-47b8-8a43-9.jpg",
    kind: "corporate-logo",
    recommendation: "logo-only",
    contentType: "image/webp",
    format: "webp",
    sha256: "1660828355eab60aa45271274989e83eb9173b804af5b5e235692f943aaf06da",
    bytes: 24250,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party SuccessFactors careers CDN asset",
    uncertainty: "Brand mark on red field; use as logo.",
  },
  {
    sourceId:
      "robert-half-buffalo-office-www-roberthalf-com-us-en-jobs-buffalo-ny-all",
    org: "Robert Half (Buffalo office)",
    organization: "Robert Half (Buffalo office)",
    localPath:
      "/jobs/sources/347bbf4c846d0ca873ffce4d7851cc769c3e1667c600077980028641890295dc.webp",
    originalUrl:
      "https://www.roberthalf.com/content/dam/roberthalf/rh_logo.png",
    imageSourceUrl:
      "https://www.roberthalf.com/us/en/locations/ny-buffalo/726-exchange-st",
    finalUrl: "https://www.roberthalf.com/content/dam/roberthalf/rh_logo.png",
    kind: "staffing-logo",
    recommendation: "logo-only",
    contentType: "image/webp",
    format: "webp",
    sha256: "347bbf4c846d0ca873ffce4d7851cc769c3e1667c600077980028641890295dc",
    bytes: 3400,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party staffing agency corporate logo",
    uncertainty: "Corporate staffing logo; use as logo.",
  },
  {
    sourceId:
      "roswell-park-comprehensive-cancer-center-roswellpark-wd5-myworkdayjobs-com-externalcareers",
    org: "Roswell Park Comprehensive Cancer Center",
    organization: "Roswell Park Comprehensive Cancer Center",
    localPath:
      "/jobs/sources/3fbb560aee8bb7487fa73f2e00cbf1fa4d0862e95961233ae315bb88b12c5ba5.jpg",
    originalUrl:
      "https://www.roswellpark.org/sites/default/files/2024-01/ead23-072523-244.jpg",
    imageSourceUrl: "https://www.roswellpark.org/careers",
    finalUrl:
      "https://www.roswellpark.org/sites/default/files/2024-01/ead23-072523-244.jpg",
    kind: "community-event-photo",
    recommendation: "usable-contextually",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "3fbb560aee8bb7487fa73f2e00cbf1fa4d0862e95961233ae315bb88b12c5ba5",
    bytes: 903801,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "First-party Roswell Park careers/community image",
    uncertainty: "Employer-specific event photo supports contextual use.",
  },
  {
    sourceId:
      "seneca-buffalo-creek-casino-seneca-gaming-corporation-thebest8hours-com-were-serving-up-opportunities",
    org: "Seneca Buffalo Creek Casino / Seneca Gaming Corporation",
    organization: "Seneca Buffalo Creek Casino / Seneca Gaming Corporation",
    localPath:
      "/jobs/sources/ddda98a6088db49482e5a8618d64f627c3a767201120312fd09efa77fb951616.webp",
    originalUrl:
      "https://thebest8hours.com/media/vkomdghb/src-h2-casino-lights.png?width=470&height=235&v=1d793a0eaa6cf50",
    imageSourceUrl: "https://thebest8hours.com/were-serving-up-opportunities/",
    finalUrl:
      "https://thebest8hours.com/media/vkomdghb/src-h2-casino-lights.png?width=470&height=235&v=1d793a0eaa6cf50",
    kind: "campaign-decorative",
    recommendation: "usable-contextually",
    contentType: "image/webp",
    format: "webp",
    sha256: "ddda98a6088db49482e5a8618d64f627c3a767201120312fd09efa77fb951616",
    bytes: 171898,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Seneca careers campaign CDN",
    uncertainty: "Decorative campaign banner; contextual use only, not a logo.",
  },
  {
    sourceId: "shea-s-performing-arts-center-www-sheas-org-join-the-sheas-team",
    org: "Shea's Performing Arts Center",
    organization: "Shea's Performing Arts Center",
    localPath:
      "/jobs/sources/fb2d018970129bd7d65d8f24fc3f343dcb6eb8652e9ee8c434804ae49e9fb089.jpg",
    originalUrl:
      "https://media.sheas.org/wp-content/uploads/2018/12/20160935/sheas-buffalo-meta.jpg",
    imageSourceUrl: "https://www.sheas.org/join-the-sheas-team/",
    finalUrl:
      "https://media.sheas.org/wp-content/uploads/2018/12/20160935/sheas-buffalo-meta.jpg",
    kind: "venue-social-photo",
    recommendation: "usable-contextually",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "fb2d018970129bd7d65d8f24fc3f343dcb6eb8652e9ee8c434804ae49e9fb089",
    bytes: 127854,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Shea's media asset",
    uncertainty: "Venue image is suitable for a contextual careers card.",
  },
  {
    sourceId:
      "suny-buffalo-state-university-jobs-buffalostate-edu-postings-search",
    org: "SUNY Buffalo State University",
    organization: "SUNY Buffalo State University",
    localPath:
      "/jobs/sources/702991f5a72681b47c0ec8da7a424ee30c9b7c2facb590b2035a4fa5c5e162e9.png",
    originalUrl:
      "https://suny.buffalostate.edu/sites/default/files/social/logo-sm.png",
    imageSourceUrl: "https://hr.buffalostate.edu/employment",
    finalUrl:
      "https://suny.buffalostate.edu/sites/default/files/social/logo-sm.png",
    kind: "social-brand",
    recommendation: "usable-contextually",
    contentType: "image/png",
    format: "png",
    sha256: "702991f5a72681b47c0ec8da7a424ee30c9b7c2facb590b2035a4fa5c5e162e9",
    bytes: 113179,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "First-party SUNY Buffalo State social/brand graphic",
    uncertainty:
      "High-resolution social/brand graphic supports a contextual card.",
  },
  {
    sourceId:
      "suny-erie-community-college-ecc-wd5-myworkdayjobs-com-careeropportunities",
    org: "SUNY Erie Community College",
    organization: "SUNY Erie Community College",
    localPath:
      "/jobs/sources/97af0a146cead597b26da04120cadcd81f056a3d4128fe814d2ac77e330b958e.png",
    originalUrl: "https://www.ecc.edu/_resources/images/misc/favicon-32x32.png",
    imageSourceUrl:
      "https://www.ecc.edu/about/work-at-suny-erie/a-great-place-to-work.html",
    finalUrl: "https://www.ecc.edu/_resources/images/misc/favicon-32x32.png",
    kind: "favicon",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "97af0a146cead597b26da04120cadcd81f056a3d4128fe814d2ac77e330b958e",
    bytes: 2231,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party SUNY Erie favicon",
    uncertainty: "Very low-resolution favicon.",
  },
  {
    sourceId:
      "sweet-home-central-school-district-www-sweethomeschools-org-jobs-employment-opportunities",
    org: "Sweet Home Central School District",
    organization: "Sweet Home Central School District",
    localPath:
      "/jobs/sources/76a4f4a11cdea5cd07d6a7d14d3e43a7d2fe4af644ba7288c25c333729be5db2.png",
    originalUrl:
      "https://resources.finalsite.net/images/v1715947767/sweethomeschoolsorg/e3a0ixul2qerry7glg7u/favicon.png",
    imageSourceUrl:
      "https://www.sweethomeschools.org/jobs/employment-opportunities",
    finalUrl:
      "https://resources.finalsite.net/images/v1715947767/sweethomeschoolsorg/e3a0ixul2qerry7glg7u/favicon.png",
    kind: "district-favicon",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "76a4f4a11cdea5cd07d6a7d14d3e43a7d2fe4af644ba7288c25c333729be5db2",
    bytes: 15299,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Finalsite CDN icon",
    uncertainty: "Square organization icon; use as logo.",
  },
  {
    sourceId: "the-bonadio-group-www-bonadio-com-careers",
    org: "The Bonadio Group",
    organization: "The Bonadio Group",
    localPath:
      "/jobs/sources/f72e50d1ae7bbc11e028619d15f8a9989e51a97141a4d1fa6dfcac1f21c71097.png",
    originalUrl:
      "https://www.bonadio.com/wp-content/uploads/cropped-tbg_ampersand-1-270x270.png",
    imageSourceUrl: "https://www.bonadio.com/careers/",
    finalUrl:
      "https://www.bonadio.com/wp-content/uploads/cropped-tbg_ampersand-1-270x270.png",
    kind: "firm-mark",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "f72e50d1ae7bbc11e028619d15f8a9989e51a97141a4d1fa6dfcac1f21c71097",
    bytes: 19459,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party firm WordPress asset",
    uncertainty: "Square ampersand mark; use as logo.",
  },
  {
    sourceId: "the-buffalo-history-museum-buffalohistory-org-job-openings",
    org: "The Buffalo History Museum",
    organization: "The Buffalo History Museum",
    localPath:
      "/jobs/sources/1d61270a227a901cb7b3563841835253b1cc8cf4267c6f8b9863ae822a3cae0f.png",
    originalUrl:
      "https://buffalohistory.org/wp-content/themes/buffalo-history-museum/assets/images/favicon-192.png",
    imageSourceUrl: "https://buffalohistory.org/job-openings/",
    finalUrl:
      "https://buffalohistory.org/wp-content/themes/buffalo-history-museum/assets/images/favicon-192.png",
    kind: "site-icon",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "1d61270a227a901cb7b3563841835253b1cc8cf4267c6f8b9863ae822a3cae0f",
    bytes: 24909,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party museum WordPress asset",
    uncertainty: "Small square icon; use as logo only.",
  },
  {
    sourceId: "the-buffalo-news-jobs-board-jobs-buffalonews-com",
    org: "The Buffalo News jobs board",
    organization: "The Buffalo News jobs board",
    localPath:
      "/jobs/sources/64a35d2a45d15048abc2e1428403fea63ac3169dc8b8c2cb3b416d8a3f765b33.png",
    originalUrl:
      "https://cdn.recruitology.com/job_board/header_logo/20220701185618-222263786036395784683082477394781201453.png",
    imageSourceUrl: "https://jobs.buffalonews.com/",
    finalUrl:
      "https://cdn.recruitology.com/job_board/header_logo/20220701185618-222263786036395784683082477394781201453.png",
    kind: "board-header",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "64a35d2a45d15048abc2e1428403fea63ac3169dc8b8c2cb3b416d8a3f765b33",
    bytes: 17765,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "Recruitology board header; direct publisher is the job board, not an employer",
    uncertainty: "Board branding, not an employer logo.",
  },
  {
    sourceId:
      "the-walt-disney-company-jobs-disneycareers-com-job-new-york-lead-content-distribution-engineer-391-96843750096",
    org: "The Walt Disney Company",
    organization: "The Walt Disney Company",
    localPath:
      "/jobs/sources/2290d7c776dc9f0bf7fa6648444e046f996d4f2da733b9b3dc111ca7d1ae0af7.jpg",
    originalUrl:
      "https://tbcdn.talentbrew.com/company/391/v3_0/img/og-image-technology_new.jpg",
    imageSourceUrl:
      "https://jobs.disneycareers.com/job/new-york/lead-content-distribution-engineer/391/96843750096",
    finalUrl:
      "https://tbcdn.talentbrew.com/company/391/v3_0/img/og-image-technology_new.jpg",
    kind: "career-social-hero",
    recommendation: "usable-contextually",
    contentType: "image/jpeg",
    format: "jpeg",
    sha256: "2290d7c776dc9f0bf7fa6648444e046f996d4f2da733b9b3dc111ca7d1ae0af7",
    bytes: 265453,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "First-party TalentBrew technology careers asset",
    uncertainty: "Wide careers/social graphic supports contextual use.",
  },
  {
    sourceId: "tops-friendly-markets-www-topsmarkets-com-hiring",
    org: "Tops Friendly Markets",
    organization: "Tops Friendly Markets",
    localPath:
      "/jobs/sources/b4fb6606a11329860ebcf30c701a7b98cb71f09c7678aba1980102ce301d59fa.png",
    originalUrl:
      "https://tops-graphics-origin.s3-us-west-2.amazonaws.com/G_Headings/Tops_logo_hires.png",
    imageSourceUrl: "https://www.topsmarkets.com/hiring",
    finalUrl:
      "https://tops-graphics-origin.s3-us-west-2.amazonaws.com/G_Headings/Tops_logo_hires.png",
    kind: "corporate-logo",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "b4fb6606a11329860ebcf30c701a7b98cb71f09c7678aba1980102ce301d59fa",
    bytes: 92704,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Tops website S3 asset",
    uncertainty: "Wide employer wordmark; use as logo.",
  },
  {
    sourceId: "univera-healthcare-careers-univerahealthcare-com-us-en",
    org: "Univera Healthcare",
    organization: "Univera Healthcare",
    localPath:
      "/jobs/sources/49c614eb6d2a230fc9092a8980c2c7f7fd66dc72e32105953fe716555a9f630f.webp",
    originalUrl:
      "https://cdn.phenompeople.com/CareerConnectResources/UNHEUS/images/CareersHomeAlt-Hero-1653055939274.jpg",
    imageSourceUrl: "https://careers.univerahealthcare.com/us/en/",
    finalUrl:
      "https://cdn.phenompeople.com/CareerConnectResources/UNHEUS/images/CareersHomeAlt-Hero-1653055939274.jpg",
    kind: "career-hero",
    recommendation: "usable-contextually",
    contentType: "image/webp",
    format: "webp",
    sha256: "49c614eb6d2a230fc9092a8980c2c7f7fd66dc72e32105953fe716555a9f630f",
    bytes: 91480,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Phenom careers CDN hero",
    uncertainty:
      "Wide careers hero; contextual use is supported by source page.",
  },
  {
    sourceId: "university-at-buffalo-www-ubjobs-buffalo-edu-postings-search",
    org: "University at Buffalo",
    organization: "University at Buffalo",
    localPath:
      "/jobs/sources/db91f68d68526095ae96eecd35a24d908344f5497d560f4947b204ed243cc6c3.png",
    originalUrl:
      "https://www.buffalo.edu/etc/designs/ubcms/clientlibs-main/images/ub-social.png.img.512.auto.png/1615975612658.png",
    imageSourceUrl: "https://www.buffalo.edu/home/careers-at-ub.html",
    finalUrl:
      "https://www.buffalo.edu/etc/designs/ubcms/clientlibs-main/images/ub-social.png.img.512.auto.png/1615975612658.png",
    kind: "social-brand",
    recommendation: "usable-contextually",
    contentType: "image/png",
    format: "png",
    sha256: "db91f68d68526095ae96eecd35a24d908344f5497d560f4947b204ed243cc6c3",
    bytes: 40134,
    capturedAt: "2026-08-10",
    directPublisherRelationship:
      "First-party University at Buffalo Adobe/UB asset",
    uncertainty:
      "High-resolution official social/brand graphic supports a contextual card.",
  },
  {
    sourceId:
      "va-western-new-york-healthcare-system-www-va-gov-western-new-york-health-care-work-with-us-jobs-and-careers",
    org: "VA Western New York Healthcare System",
    organization: "VA Western New York Healthcare System",
    localPath:
      "/jobs/sources/722dba175e3c22b2d90aa52dc0d98750e377d751a692efd2136fb82d54c503ec.png",
    originalUrl: "https://www.va.gov/img/design/logo/va-og-image.png",
    imageSourceUrl:
      "https://www.va.gov/western-new-york-health-care/work-with-us/jobs-and-careers/",
    finalUrl: "https://www.va.gov/img/design/logo/va-og-image.png",
    kind: "government-social-hero",
    recommendation: "usable-contextually",
    contentType: "image/png",
    format: "png",
    sha256: "722dba175e3c22b2d90aa52dc0d98750e377d751a692efd2136fb82d54c503ec",
    bytes: 33039,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party VA.gov OG image",
    uncertainty:
      "Official government social/brand image supports contextual use.",
  },
  {
    sourceId: "wegmans-food-markets-jobs-wegmans-com-en-buffalo-jobs",
    org: "Wegmans Food Markets",
    organization: "Wegmans Food Markets",
    localPath:
      "/jobs/sources/492bb3c032f343a286394439afe842e665058ad6d49b4670afe5a0169393fa51.png",
    originalUrl:
      "https://tbcdn.talentbrew.com/company/1839/gst_v1_0/wegmans-careers-logo-new.png",
    imageSourceUrl: "https://jobs.wegmans.com/en/buffalo-jobs",
    finalUrl:
      "https://tbcdn.talentbrew.com/company/1839/gst_v1_0/wegmans-careers-logo-new.png",
    kind: "corporate-logo",
    recommendation: "logo-only",
    contentType: "image/png",
    format: "png",
    sha256: "492bb3c032f343a286394439afe842e665058ad6d49b4670afe5a0169393fa51",
    bytes: 6899,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party TalentBrew careers asset",
    uncertainty: "Wide employer wordmark; use as logo.",
  },
  {
    sourceId:
      "west-seneca-central-school-district-wscschools-recruitfront-com-jobopportunities",
    org: "West Seneca Central School District",
    organization: "West Seneca Central School District",
    localPath:
      "/jobs/sources/ed9504642e32370cba7b25a5c9cf3e44432a5e933520e1697ca429de4f83f211.ico",
    originalUrl:
      "https://resources.finalsite.net/images/v1757019312/wscschoolsorg/kqkgbynvt82yejh8svla/favicon.ico",
    imageSourceUrl:
      "https://www.wscschools.org/staff-resources/human-resources",
    finalUrl:
      "https://resources.finalsite.net/images/v1757019312/wscschoolsorg/kqkgbynvt82yejh8svla/favicon.ico",
    kind: "district-favicon",
    recommendation: "logo-only",
    contentType: "image/x-icon",
    format: "ico",
    sha256: "ed9504642e32370cba7b25a5c9cf3e44432a5e933520e1697ca429de4f83f211",
    bytes: 15406,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Finalsite CDN favicon",
    uncertainty: "ICO dimensions were not retrievable.",
  },
  {
    sourceId: "wgrz-tv-tegna-job-boards-greenhouse-io-tegnainc-jobs-4761903007",
    org: "WGRZ-TV / TEGNA",
    organization: "WGRZ-TV / TEGNA",
    localPath:
      "/jobs/sources/93d7db350b28148bdd81838897a4625cbd5623ae27a0561780eb314ab3d76f7c.webp",
    originalUrl:
      "https://www.tegna.com/wp-content/uploads/2021/08/cropped-T_favicon_512x512-32x32-1.png",
    imageSourceUrl: "https://job-boards.greenhouse.io/tegnainc/jobs/4761903007",
    finalUrl:
      "https://www.tegna.com/wp-content/uploads/2021/08/cropped-T_favicon_512x512-32x32-1.png",
    kind: "station-favicon",
    recommendation: "logo-only",
    contentType: "image/webp",
    format: "webp",
    sha256: "93d7db350b28148bdd81838897a4625cbd5623ae27a0561780eb314ab3d76f7c",
    bytes: 120,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party TEGNA favicon",
    uncertainty: "Extremely small favicon; use as logo only.",
  },
  {
    sourceId:
      "williamsville-central-school-district-www-williamsvillek12-org-departments-human-resources-career-opportunities-current-openings",
    org: "Williamsville Central School District",
    organization: "Williamsville Central School District",
    localPath:
      "/jobs/sources/7b2e2f538bd2ffb1b1b2746cc810ec3654f428356ad7a73f1621945236009cc3.ico",
    originalUrl:
      "https://resources.finalsite.net/images/v1707316657/williamsvillek12org/ljurj7yappfoy1u1sysi/Favicon-WLogoHorizontalCOLOR.ico",
    imageSourceUrl:
      "https://www.williamsvillek12.org/departments/human-resources/career-opportunities/current-openings",
    finalUrl:
      "https://resources.finalsite.net/images/v1707316657/williamsvillek12org/ljurj7yappfoy1u1sysi/Favicon-WLogoHorizontalCOLOR.ico",
    kind: "district-favicon",
    recommendation: "logo-only",
    contentType: "image/x-icon",
    format: "ico",
    sha256: "7b2e2f538bd2ffb1b1b2746cc810ec3654f428356ad7a73f1621945236009cc3",
    bytes: 15406,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Finalsite CDN favicon",
    uncertainty: "ICO dimensions were not retrievable.",
  },
  {
    sourceId: "wkbw-tv-scripps-www-wkbw-com-yourmove",
    org: "WKBW-TV / Scripps",
    organization: "WKBW-TV / Scripps",
    localPath:
      "/jobs/sources/8204146245e1f8663dfa1ea07b3e3282b94f3ec96250e118623f30591100115b.png",
    originalUrl:
      "https://ewscripps.brightspotcdn.com/dims4/default/858160b/2147483647/strip/true/crop/1280x672+0+24/resize/1200x630!/quality/90/?url=http%3A%2F%2Fewscripps-brightspot.s3.amazonaws.com%2F82%2Fe0%2Fc4c6d3f04d94ab56368972e362f5%2Fdefault.png",
    imageSourceUrl: "https://www.wkbw.com/yourmove",
    finalUrl:
      "https://ewscripps.brightspotcdn.com/dims4/default/858160b/2147483647/strip/true/crop/1280x672+0+24/resize/1200x630!/quality/90/?url=http%3A%2F%2Fewscripps-brightspot.s3.amazonaws.com%2F82%2Fe0%2Fc4c6d3f04d94ab56368972e362f5%2Fdefault.png",
    kind: "station-brand-social",
    recommendation: "usable-contextually",
    contentType: "image/png",
    format: "png",
    sha256: "8204146245e1f8663dfa1ea07b3e3282b94f3ec96250e118623f30591100115b",
    bytes: 529210,
    capturedAt: "2026-08-10",
    directPublisherRelationship: "First-party Scripps/Brightspot station asset",
    uncertainty:
      "High-resolution station brand/social graphic can support a contextual card.",
  },
] as const satisfies readonly JobSourceImageManifestEntry[];
