/**
 * seed-buffalo-ecosystem.ts
 *
 * Seeds Firestore with real Buffalo/WNY ecosystem organizations and opportunities.
 * Idempotent — uses deterministic doc IDs and Firestore set() with merge.
 *
 * Usage:
 *   npx tsx scripts/seed-buffalo-ecosystem.ts [--dry-run]
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 env var.
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const DRY_RUN = process.argv.includes("--dry-run");

function initFirebase() {
  if (getApps().length > 0) {
    return getFirestore();
  }

  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 env var is required");
  }

  const serviceAccount = JSON.parse(
    Buffer.from(base64, "base64").toString("utf-8"),
  );

  initializeApp({ credential: cert(serviceAccount) });
  return getFirestore();
}

// ── Organization seed data ────────────────────────────────────────

interface OrgSeed {
  name: string;
  slug: string;
  type: string;
  websiteUrl: string;
  description: string;
}

const ORGS: OrgSeed[] = [
  {
    name: "43North",
    slug: "43north",
    type: "accelerator",
    websiteUrl: "https://43north.org",
    description:
      "Buffalo's $5M annual startup competition. 5 winners receive $1M each for 5% equity, plus free Class A office space at Seneca One Tower and access to a 1,000+ investor network.",
  },
  {
    name: "UB Cultivator",
    slug: "ub-cultivator",
    type: "accelerator",
    websiteUrl: "https://www.buffalo.edu/entrepreneurship.html",
    description:
      "University at Buffalo's pre-seed accelerator supporting student and faculty ventures with funding, mentorship, and workspace.",
  },
  {
    name: "Launch NY",
    slug: "launch-ny",
    type: "vc",
    websiteUrl: "https://launchny.org",
    description:
      "Venture development organization providing seed investment ($50K-$200K) and hands-on mentoring to high-growth startups across Upstate NY.",
  },
  {
    name: "BootSector",
    slug: "bootsector",
    type: "community",
    websiteUrl: "https://joinbootsector.com",
    description:
      "Buffalo's startup community hub. Runs weekly coffee meetups, annual Startup Week, and connects founders across WNY.",
  },
  {
    name: "TechBuffalo",
    slug: "tech-buffalo",
    type: "nonprofit",
    websiteUrl: "https://techbuffalo.org",
    description:
      "Nonprofit connecting Buffalo's tech community through events, internship programs (PowerUpTech), and the annual Women in Tech WNY conference.",
  },
  {
    name: "Buffalo Angels / WNYVA",
    slug: "buffalo-angels",
    type: "vc",
    websiteUrl: "https://wnyventure.com",
    description:
      "Western New York Venture Association — angel investor group providing $100K-$250K investments to early-stage companies in the Buffalo region.",
  },
  {
    name: "BNMC Innovation Center",
    slug: "bnmc",
    type: "accelerator",
    websiteUrl: "https://bnmc.org",
    description:
      "Buffalo Niagara Medical Campus innovation hub supporting life sciences and health tech startups with mentorship, lab space, and industry connections.",
  },
  {
    name: "Per Scholas Buffalo",
    slug: "per-scholas-buffalo",
    type: "nonprofit",
    websiteUrl: "https://perscholas.org",
    description:
      "Free 13-week IT training program in Buffalo. No-cost career-change pathway into tech with job placement support.",
  },
  {
    name: "Forge Buffalo",
    slug: "forge-buffalo",
    type: "community",
    websiteUrl: "https://forgebuffalo.com",
    description:
      "Community platform connecting Buffalo startups with talent. Runs a startup job board and talent-matching events.",
  },
  {
    name: "Women's Business Center of WNY",
    slug: "womens-business-center",
    type: "nonprofit",
    websiteUrl: "https://thewomensbusinesscenter.com",
    description:
      "SBA-funded center providing free business counseling, training, and mentorship to women entrepreneurs in Western New York.",
  },
  {
    name: "SCORE Buffalo Niagara",
    slug: "score-buffalo",
    type: "nonprofit",
    websiteUrl: "https://buffaloniagara.score.org",
    description:
      "Free business mentoring from experienced entrepreneurs and executives. Part of the national SCORE network, serving the Buffalo Niagara region.",
  },
  {
    name: "Radial Ventures",
    slug: "radial-ventures",
    type: "vc",
    websiteUrl: "https://43northfoundation.org",
    description:
      "Venture studio arm of the 43North Foundation. Builds companies from scratch in Buffalo, part of a $100M ecosystem investment (2025-2035).",
  },
  {
    name: "Buffalo Code & Coffee",
    slug: "buffalo-code-coffee",
    type: "community",
    websiteUrl: "https://meetup.com/buffalo-code-coffee",
    description:
      "Biweekly casual meetup for developers in the Buffalo area. Low-key networking over coffee and code.",
  },
];

// ── Opportunity seed data ─────────────────────────────────────────

interface OppSeed {
  title: string;
  orgSlug: string | null; // null = system-level (no org linkage)
  orgName: string;
  type: string;
  tags: string[];
  description: string;
  link: string;
  deadline?: string;
}

const OPPS: OppSeed[] = [
  {
    title: "$1M Startup Competition",
    orgSlug: "43north",
    orgName: "43North",
    type: "grant",
    tags: ["startup", "funding", "competition", "equity"],
    description:
      "Annual $5M competition — 5 winners each receive $1M for 5% equity. Requires CEO + 50% staff relocation to Buffalo for 12 months. Applications open May-July, finals in October.",
    link: "https://43north.org/founders/program/",
    deadline: "2026-07-31",
  },
  {
    title: "$100K Pre-Seed Program",
    orgSlug: "ub-cultivator",
    orgName: "UB Cultivator",
    type: "grant",
    tags: ["pre-seed", "funding", "wny", "accelerator"],
    description:
      "UB's pre-seed accelerator for student and faculty ventures. Provides funding, mentorship, and workspace to turn research and ideas into startups.",
    link: "https://www.buffalo.edu/entrepreneurship.html",
  },
  {
    title: "Seed Investment ($50-200K)",
    orgSlug: "launch-ny",
    orgName: "Launch NY",
    type: "grant",
    tags: ["seed", "funding", "upstate-ny"],
    description:
      "Seed-stage investment with hands-on venture development support. Focused on high-growth startups across Upstate New York's 27-county region.",
    link: "https://launchny.org/entrepreneurs/",
  },
  {
    title: "Buffalo Startup Coffee",
    orgSlug: "bootsector",
    orgName: "BootSector",
    type: "event",
    tags: ["networking", "weekly", "buffalo"],
    description:
      "Weekly casual meetup for Buffalo founders and startup-curious people. No agenda, no pitch — just coffee and conversation with fellow builders.",
    link: "https://joinbootsector.com",
  },
  {
    title: "Buffalo Startup Week",
    orgSlug: "bootsector",
    orgName: "BootSector",
    type: "event",
    tags: ["networking", "annual", "startup"],
    description:
      "Annual week-long celebration of Buffalo's startup ecosystem. Panels, workshops, pitch competitions, and networking events across the city.",
    link: "https://joinbootsector.com",
  },
  {
    title: "PowerUpTech Internships",
    orgSlug: "tech-buffalo",
    orgName: "TechBuffalo",
    type: "internship",
    tags: ["tech", "internship", "buffalo"],
    description:
      "TechBuffalo's internship program connecting local tech companies with emerging talent. Paid positions across software, design, and operations.",
    link: "https://techbuffalo.org",
  },
  {
    title: "Women in Tech WNY",
    orgSlug: "tech-buffalo",
    orgName: "TechBuffalo",
    type: "event",
    tags: ["women", "tech", "networking", "annual"],
    description:
      "Annual conference celebrating and connecting women in Western New York's tech industry. Talks, workshops, and networking.",
    link: "https://techbuffalo.org",
  },
  {
    title: "Angel Investment $100-250K",
    orgSlug: "buffalo-angels",
    orgName: "Buffalo Angels / WNYVA",
    type: "grant",
    tags: ["angel", "funding", "accredited"],
    description:
      "Angel investment from Western New York Venture Association members. Typical checks of $100K-$250K for early-stage companies with traction.",
    link: "https://wnyventure.com",
  },
  {
    title: "Free IT Training (13 weeks)",
    orgSlug: "per-scholas-buffalo",
    orgName: "Per Scholas Buffalo",
    type: "resource",
    tags: ["training", "career-change", "free"],
    description:
      "Tuition-free, 13-week intensive IT training. No prior tech experience needed. Includes job placement support and career coaching.",
    link: "https://perscholas.org/locations/buffalo/",
  },
  {
    title: "IC Success Program",
    orgSlug: "bnmc",
    orgName: "BNMC Innovation Center",
    type: "mentorship",
    tags: ["mentorship", "life-sciences", "buffalo"],
    description:
      "Innovation Center mentorship program for life sciences and health tech startups. Connects founders with industry experts and Buffalo Niagara Medical Campus resources.",
    link: "https://bnmc.org",
  },
  {
    title: "Startup Job Board",
    orgSlug: "forge-buffalo",
    orgName: "Forge Buffalo",
    type: "resource",
    tags: ["jobs", "startup", "talent"],
    description:
      "Curated job board connecting talent with Buffalo-area startups. Browse open roles across engineering, design, marketing, and operations.",
    link: "https://forgebuffalo.com",
  },
  {
    title: "Free Business Counseling (Women)",
    orgSlug: "womens-business-center",
    orgName: "Women's Business Center of WNY",
    type: "mentorship",
    tags: ["women", "mentorship", "free"],
    description:
      "SBA-funded one-on-one business counseling for women entrepreneurs. Free sessions covering business planning, funding strategy, and growth.",
    link: "https://thewomensbusinesscenter.com",
  },
  {
    title: "Free Business Mentoring",
    orgSlug: "score-buffalo",
    orgName: "SCORE Buffalo Niagara",
    type: "mentorship",
    tags: ["mentorship", "free", "small-business"],
    description:
      "Free mentoring from experienced business leaders. SCORE volunteers help with business plans, marketing, financials, and growth strategy.",
    link: "https://buffaloniagara.score.org",
  },
  {
    title: "NY Pre-Seed Matching Fund ($50-250K)",
    orgSlug: null,
    orgName: "New York State",
    type: "grant",
    tags: ["funding", "matching", "ny-state"],
    description:
      "New York State matching fund for pre-seed investments. Matches qualified investor capital $50K-$250K for early-stage startups based in NY.",
    link: "https://esd.ny.gov",
  },
  {
    title: "Biweekly Code & Coffee",
    orgSlug: "buffalo-code-coffee",
    orgName: "Buffalo Code & Coffee",
    type: "event",
    tags: ["developers", "networking", "biweekly"],
    description:
      "Casual biweekly meetup for Buffalo-area developers. Bring your laptop, grab coffee, and work alongside other builders. All skill levels welcome.",
    link: "https://meetup.com/buffalo-code-coffee",
  },
  {
    title: "BSides Buffalo (Cybersecurity)",
    orgSlug: null,
    orgName: "BSides Buffalo",
    type: "event",
    tags: ["cybersecurity", "conference", "annual"],
    description:
      "Annual community-driven cybersecurity conference in Buffalo. Talks, workshops, and CTF competitions for security professionals and enthusiasts.",
    link: "https://bsidesbuffalo.org",
  },
  {
    title: "START-UP NY (10yr Tax-Free)",
    orgSlug: null,
    orgName: "New York State",
    type: "resource",
    tags: ["tax", "incentive", "ny-state"],
    description:
      "New York State program offering 10 years of tax-free operation for startups affiliated with NY universities. No income tax, sales tax, or property tax.",
    link: "https://startup.ny.gov",
  },
  {
    title: "WNY Innovation Hot Spot (5yr Tax)",
    orgSlug: null,
    orgName: "WNY Innovation Hot Spot",
    type: "resource",
    tags: ["tax", "incentive", "wny"],
    description:
      "Empire State Development-designated innovation hot spot. 5-year tax benefits for qualified startups in the Western New York region.",
    link: "https://esd.ny.gov",
  },
  {
    title: "Panasci Competition ($25K)",
    orgSlug: null,
    orgName: "Syracuse University",
    type: "grant",
    tags: ["students", "competition"],
    description:
      "Annual business plan competition for university students. Up to $25K in prizes for the best student ventures in New York State.",
    link: "https://whitman.syr.edu/eee/panasci-competition/",
  },
  {
    title: "QETC Tax Credits",
    orgSlug: null,
    orgName: "New York State",
    type: "resource",
    tags: ["tax", "credits", "tech-company"],
    description:
      "Qualified Emerging Technology Company tax credits. NY State program offering tax credits for R&D spending and job creation at eligible tech companies.",
    link: "https://esd.ny.gov",
  },
];

// ── Main ──────────────────────────────────────────────────────────

async function run() {
  const db = initFirebase();

  console.log(
    `Seeding Buffalo ecosystem: ${ORGS.length} orgs, ${OPPS.length} opportunities`,
  );
  if (DRY_RUN) {
    console.log("DRY RUN — no writes\n");
  }

  // Build slug → doc ID map for org linkage
  const orgDocIds: Record<string, string> = {};

  // ── Seed organizations ──────────────────────────────────────────
  console.log("\n── Organizations ──");
  for (const org of ORGS) {
    const docId = `org-${org.slug}`;
    orgDocIds[org.slug] = docId;

    const data = {
      name: org.name,
      slug: org.slug,
      type: org.type,
      websiteUrl: org.websiteUrl,
      description: org.description,
      status: "active",
      memberUids: [],
      createdBy: "system",
      createdAt: FieldValue.serverTimestamp(),
    };

    if (DRY_RUN) {
      console.log(`  WOULD  ${docId} — ${org.name}`);
    } else {
      await db
        .collection("organizations")
        .doc(docId)
        .set(data, { merge: true });
      console.log(`  OK     ${docId} — ${org.name}`);
    }
  }

  // ── Seed opportunities ──────────────────────────────────────────
  console.log("\n── Opportunities ──");
  for (const opp of OPPS) {
    const oppSlug = opp.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const orgPart = opp.orgSlug ?? "system";
    const docId = `opp-${orgPart}-${oppSlug}`;

    const data: Record<string, unknown> = {
      title: opp.title,
      description: opp.description,
      organization: opp.orgName,
      type: opp.type,
      tags: opp.tags,
      link: opp.link,
      addedBy: "system",
      active: true,
      status: "approved",
      source: "seed",
      flagCount: 0,
      flaggedBy: [],
      createdAt: FieldValue.serverTimestamp(),
    };

    if (opp.deadline) {
      data["deadline"] = opp.deadline;
    }

    if (opp.orgSlug && orgDocIds[opp.orgSlug]) {
      data["orgId"] = orgDocIds[opp.orgSlug];
    }

    if (DRY_RUN) {
      console.log(`  WOULD  ${docId} — ${opp.title}`);
    } else {
      await db
        .collection("opportunities")
        .doc(docId)
        .set(data, { merge: true });
      console.log(`  OK     ${docId} — ${opp.title}`);
    }
  }

  console.log(
    `\nDone. ${ORGS.length} organizations + ${OPPS.length} opportunities seeded.`,
  );
}

run().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
