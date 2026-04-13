/**
 * Seed the opportunities collection with curated listings.
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/seed-opportunities.ts
 *
 * Writes directly to Firestore with status:"approved" so they
 * appear immediately. Skips any opportunity whose title already
 * exists to make re-runs safe.
 *
 * Reads FIREBASE_SERVICE_ACCOUNT_BASE64 from env (same as the app).
 */

import {
  cert,
  getApps,
  initializeApp,
  type ServiceAccount,
} from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

// ── Clear emulator env vars to connect to production ────
if (process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] !== "1") {
  delete process.env["FIRESTORE_EMULATOR_HOST"];
  delete process.env["FIREBASE_AUTH_EMULATOR_URL"];
  delete process.env["FIREBASE_STORAGE_EMULATOR_HOST"];
}

// ── Firebase init ──────────────────────────────────────
if (!getApps().length) {
  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) {
    console.error(
      "FIREBASE_SERVICE_ACCOUNT_BASE64 env var is not set.\nRun with: npx tsx --env-file=.env.local scripts/seed-opportunities.ts",
    );
    process.exit(1);
  }
  const serviceAccount = JSON.parse(
    Buffer.from(base64, "base64").toString("utf-8"),
  ) as ServiceAccount;
  initializeApp({ credential: cert(serviceAccount) });
}
const db = getFirestore();

// ── Opportunity seed data ──────────────────────────────
interface SeedOpportunity {
  title: string;
  description: string;
  organization: string;
  type:
    | "internship"
    | "job"
    | "grant"
    | "mentorship"
    | "event"
    | "resource"
    | "collaboration";
  tags: string[];
  deadline: string;
  link: string;
}

const opportunities: SeedOpportunity[] = [
  // ── GRANTS ─────────────────────────────────────────
  {
    title: "Emergent Ventures — grants for ambitious builders",
    description:
      "Non-dilutive grants from $1K–$50K for builders working on ideas that could meaningfully improve society. Short application, rolling review, 2–3 week response time. Run by economist Tyler Cowen at the Mercatus Center. No incorporation required.",
    organization: "Mercatus Center / George Mason University",
    type: "grant",
    tags: ["startup", "research", "ai", "open-source"],
    deadline: "Rolling",
    link: "https://www.mercatus.org/emergent-ventures",
  },
  {
    title: "1517 Medici Project — micro-grants for young makers",
    description:
      "No-strings grants ($1K+) for students or dropouts building real projects. Apply by recording a 5-minute Loom video explaining what you're working on. Funds sent via Venmo. No equity, no IP claims.",
    organization: "1517 Fund",
    type: "grant",
    tags: ["startup", "engineering", "design", "mobile-app"],
    deadline: "Rolling",
    link: "https://www.1517fund.com/medici",
  },
  {
    title: "O'Shaughnessy Fellowship — $100K, zero equity",
    description:
      "10 fellowships of $100K each and up to 20 grants of $10K — fully non-dilutive. For researchers, builders, and creatives. Any discipline, no degree required. Global applicants welcome.",
    organization: "O'Shaughnessy Ventures",
    type: "grant",
    tags: ["startup", "research", "ai"],
    deadline: "April 30, 2026",
    link: "https://www.osvfellowship.com/",
  },

  // ── FELLOWSHIPS & PROGRAMS ──────────────────────────
  {
    title: "Recurse Center — free programming retreat + hiring network",
    description:
      "Free, self-directed 6 or 12-week retreat to work on hard programming problems with serious builders. No curriculum, no grades. RC connects alumni with companies that pay RC to hire them. Many get hired directly out of retreat. Remote with NYC hub.",
    organization: "Recurse Center",
    type: "resource",
    tags: ["engineering", "ai", "open-source"],
    deadline: "Rolling — batches start every 6 weeks",
    link: "https://www.recurse.com/apply",
  },
  {
    title:
      "MLH Fellowship — paid open source contributions (remote, $5K stipend)",
    description:
      "12-week paid fellowship contributing to real open-source projects used by Meta, GitHub, and AWS. 20 hrs/week. Your GitHub history IS the application. No degree required. Remote — apply from Buffalo.",
    organization: "Major League Hacking",
    type: "internship",
    tags: ["engineering", "open-source", "ai"],
    deadline: "April 30, 2026 — rolling admissions",
    link: "https://fellowship.mlh.io/programs/open-source",
  },

  // ── BUFFALO JOBS (real postings, apply now) ─────────
  {
    title: "Odoo — Full Stack Engineer, Buffalo (hybrid, $75K–$115K)",
    description:
      "Real product company (ERP/CRM/ecommerce suite) with a downtown Buffalo office at 40 Fountain Plaza. Python and PostgreSQL — you own entire upgrade migrations, not CRUD tickets. Hybrid: 3 days onsite, 2 remote. Two open seats.",
    organization: "Odoo",
    type: "job",
    tags: ["engineering", "saas", "buffalo"],
    deadline: "Open now",
    link: "https://www.odoo.com/jobs/apply/1254",
  },
  {
    title: "ACV Auctions — Software Engineer III, Vehicle Intelligence",
    description:
      "Buffalo's biggest tech success story. Python/Java, Kubernetes, real product at real scale. Work on the AI systems that evaluate used vehicles for the largest wholesale auto marketplace.",
    organization: "ACV Auctions",
    type: "job",
    tags: ["engineering", "ai", "startup", "buffalo"],
    deadline: "Open now",
    link: "https://www.linkedin.com/jobs/view/software-engineer-iii-vehicle-intelligence-at-acv-auctions-4385545082",
  },
  {
    title: "IBM Buffalo — Application Developer Intern (entry level)",
    description:
      "IBM's Client Innovation Center in Buffalo. Lowest barrier to entry in the market — high school diploma plus basic programming. High performers convert to full-time Associate Application Developer. Onsite Buffalo.",
    organization: "IBM",
    type: "internship",
    tags: ["engineering", "buffalo"],
    deadline: "Open now",
    link: "https://www.linkedin.com/jobs/view/application-developer-intern-%E2%80%93-client-innovation-center-entry-level-at-ibm-4372613915",
  },
  {
    title: "IBM Buffalo — Application Developer Intern 2026, Asset Management",
    description:
      "Financial services domain exposure at a global company, onsite in Buffalo. Part of IBM's Client Innovation Center with a real conversion pipeline to full-time roles.",
    organization: "IBM",
    type: "internship",
    tags: ["engineering", "buffalo"],
    deadline: "Open now",
    link: "https://www.linkedin.com/jobs/view/application-developer-intern-2026-asset-management-at-ibm-4387535890",
  },
  {
    title:
      "IBM Buffalo — Application Developer 2026, Adobe Experience Manager (full-time)",
    description:
      "Full-time application developer role at IBM's Buffalo office. CMS engineering at enterprise scale on the Adobe Experience Manager platform. Posted within the last week.",
    organization: "IBM",
    type: "job",
    tags: ["engineering", "buffalo"],
    deadline: "Open now",
    link: "https://www.linkedin.com/jobs/view/application-developer-2026-adobe-experience-manager-at-ibm-4396158503",
  },
  {
    title: "M&T Bank — Software Engineer II, Buffalo ($147K)",
    description:
      "465 Main Street, downtown Buffalo. 4 days onsite. The salary is real for Buffalo — $147K for a mid-level role. Legacy mainframe stack (COBOL) but the pay reflects the specialization.",
    organization: "M&T Bank",
    type: "job",
    tags: ["engineering", "buffalo"],
    deadline: "Open now",
    link: "https://www.indeed.com/viewjob?jk=7779d888a5d53f65",
  },
  {
    title: "Zero Hash — Technical Support Engineer (Buffalo, remote eligible)",
    description:
      "Crypto infrastructure company serving Morgan Stanley, Stripe, BlackRock. $280M raised. Python/TypeScript, REST APIs, incident management. Buffalo-Niagara area, remote eligible.",
    organization: "Zero Hash",
    type: "job",
    tags: ["engineering", "startup", "buffalo"],
    deadline: "Open now",
    link: "https://www.linkedin.com/jobs/view/technical-support-engineer-amer-at-zerohash-4384435906",
  },
  {
    title: "Stark Tech — Programmer I, Buffalo",
    description:
      "Building automation and controls programming (BACnet, Modbus, Tridium Niagara) for a local commercial facilities company. Niche stack with genuine ownership from day one.",
    organization: "Stark Tech",
    type: "job",
    tags: ["engineering", "buffalo"],
    deadline: "Open now",
    link: "https://www.linkedin.com/jobs/view/programmer-i-at-stark-tech-4390321221",
  },
  {
    title: "43North Network — 269 open roles across 149 startups",
    description:
      "The 43North portfolio job board. Filter by engineering, design, product, or data. Mix of Buffalo-based and remote roles at funded startups. Updated regularly.",
    organization: "43North",
    type: "resource",
    tags: ["startup", "engineering", "design", "buffalo"],
    deadline: "Always open",
    link: "https://jobs.43north.org",
  },

  // ── COMPETITIONS & HACKATHONS ──────────────────────
  {
    title: "The Pitch by Deel — up to $1M SAFE for startups",
    description:
      "Global 7-region startup pitch tournament. Submit a 3-minute pitch video — no fee, no pitch deck required upfront. Up to 100 startups receive $50K SAFE. Up to 10 global finalists receive $1M SAFE. Total pool: $15M.",
    organization: "Deel",
    type: "event",
    tags: ["startup", "saas", "ai"],
    deadline:
      "Rolling — closes 2 weeks before each regional final (Global Finale May 18)",
    link: "https://www.deel.com/the-pitch-by-deel/",
  },
  {
    title: "USAII Global AI Hackathon — virtual, students welcome",
    description:
      "Fully virtual international AI hackathon. $15,000+ prize pool + AI certification scholarships. Teams of 2–5. No prior hackathon experience required. Tracks for high school through doctoral students.",
    organization: "United States AI Institute",
    type: "event",
    tags: ["ai", "engineering", "research"],
    deadline: "Build week June 14–21, 2026",
    link: "https://aihackathon.usaii.org/",
  },

  // ── BUFFALO / WNY ──────────────────────────────────
  {
    title: "43North Portfolio Companies — jobs in Buffalo (updated monthly)",
    description:
      "Monthly curated job board from 43North — Buffalo's $5M startup competition. Roles across data engineering, robotics, biotech, climate, and mental health tech at portfolio companies headquartered in Buffalo.",
    organization: "43North",
    type: "job",
    tags: ["startup", "engineering", "ai", "buffalo"],
    deadline: "Rolling — updated monthly",
    link: "https://43north.org/43north-portfolio-companies-hiring-in-buffalo-march-2026/",
  },
  {
    title: "43North Career Fair — April 15, Buffalo",
    description:
      "In-person career fair at Seneca One Tower during Buffalo Startup Week. Meet hiring managers from 43North portfolio startups. Free admission.",
    organization: "43North",
    type: "event",
    tags: ["startup", "engineering", "buffalo"],
    deadline: "April 15, 2026",
    link: "https://43north.org/",
  },
  {
    title:
      "UB Cultivator — up to $100K for WNY founders (no UB affiliation needed)",
    description:
      "9-month pre-seed program: 3 months of mentorship + coaching, then 6 months with up to $100K investment + free co-working. Open to early-stage founders in Erie, Niagara, Chautauqua, Cattaraugus, or Allegany County. Underrepresented founders encouraged.",
    organization: "University at Buffalo",
    type: "grant",
    tags: ["startup", "saas", "ai", "buffalo"],
    deadline: "Rolling",
    link: "https://www.buffalo.edu/partnerships/about/programs/ub-cultivator.html",
  },
  {
    title: "Launch NY — seed financing for Upstate NY startups",
    description:
      "Seed-stage investment and technical assistance for startups anywhere in Upstate NY. Deployed $2.6M across 17 companies in 2025. LP Fund II backed by 400+ accredited investors.",
    organization: "Launch NY",
    type: "grant",
    tags: ["startup", "saas", "buffalo"],
    deadline: "Rolling",
    link: "https://launchny.org",
  },
  {
    title: "43North Startup Competition — $1M for 5% equity",
    description:
      "Annual $5M competition — 5 companies receive $1M each plus a year-long Buffalo-based accelerator at Seneca One Tower. Must have paying customers and 3+ team members. 2026 waitlist open now.",
    organization: "43North",
    type: "grant",
    tags: ["startup", "saas", "ai", "buffalo"],
    deadline: "2026 round — get on waitlist now",
    link: "https://43north.org/founders/program/",
  },
  {
    title: "Jacobs Institute — Summer 2026 Medtech Internship",
    description:
      "10-week full-time internship at Buffalo Niagara Medical Campus, June 1 – Aug 7. Engineering work in vascular medical device development — 3D-printed models, test fixtures, prototypes. Mentored by engineering team.",
    organization: "Jacobs Institute",
    type: "internship",
    tags: ["engineering", "design", "buffalo"],
    deadline:
      "Applications being reviewed — contact pmarcucci@jacobsinstitute.org",
    link: "https://jacobsinstitute.org/careers/internships/",
  },
  {
    title: "Moog Inc. — Engineering Internships in East Aurora / Buffalo",
    description:
      "Structured block internships (Spring/Summer/Fall) across engineering, IT/CS, supply chain at one of Buffalo's largest aerospace & defense companies. 3.0+ GPA preferred.",
    organization: "Moog Inc.",
    type: "internship",
    tags: ["engineering", "buffalo"],
    deadline: "Rolling by block — Summer 2026 apply now",
    link: "https://www.moog.com/careers/students-interns.html",
  },
  {
    title: "WNY Incubator Network — free co-working + NY State tax credits",
    description:
      "State-funded incubator network with space at UB Baird Research Park, BNMC Innovation Center, and more. Includes pitch prep, embedded consultants, and 5 years of NY State sales and income tax credits for qualifying startups.",
    organization: "UB / NYSTAR",
    type: "resource",
    tags: ["startup", "engineering", "buffalo"],
    deadline: "Rolling — funded through December 2026",
    link: "https://www.wnyincubators.com/",
  },
  {
    title:
      "UB CoLab (Blackstone LaunchPad) — free startup resources for UB students",
    description:
      "Free workshops, pitch coaching, competitions, and venture mentorship for any enrolled UB student. Connected to the Panasci Competition ($65K first prize). Year-round programming.",
    organization: "University at Buffalo",
    type: "resource",
    tags: ["startup", "engineering", "buffalo"],
    deadline: "Always open",
    link: "https://www.buffalo.edu/partnerships/about/programs/blackstone-launchpad.html",
  },
  {
    title: "Buffalo Startup Weekend — build a prototype in 54 hours",
    description:
      "Techstars-format weekend event at UB: pitch an idea Friday night, form a team, build a prototype, present to judges Sunday. Top 3 teams win prizes. No prior startup experience needed.",
    organization: "Techstars / UB",
    type: "event",
    tags: ["startup", "engineering", "design", "buffalo"],
    deadline: "Annual — check UB calendar for 2026 dates",
    link: "https://calendar.buffalo.edu/event/startup-weekend-buffalo/",
  },

  // ── RESOURCES ──────────────────────────────────────
  {
    title: "Devpost — find hackathons with prizes (updated weekly)",
    description:
      "The largest hackathon discovery platform. Filter by online, prize amount, and tech stack. New hackathons posted weekly. Bookmark this and check back — the best way to find competitions year-round.",
    organization: "Devpost",
    type: "resource",
    tags: ["engineering", "ai", "startup", "design"],
    deadline: "Always open",
    link: "https://devpost.com/hackathons",
  },
];

// ── Seed logic ─────────────────────────────────────────
async function seed() {
  // Fetch existing titles to avoid duplicates
  const existing = await db.collection("opportunities").get();
  const existingTitles = new Set(
    existing.docs.map((d) => (d.data() as { title?: string }).title),
  );

  let created = 0;
  let skipped = 0;

  for (const opp of opportunities) {
    if (existingTitles.has(opp.title)) {
      console.log(`  skip: "${opp.title}" (already exists)`);
      skipped++;
      continue;
    }

    await db.collection("opportunities").add({
      ...opp,
      addedBy: "seed-script",
      active: true,
      status: "approved",
      flagCount: 0,
      flaggedBy: [],
      createdAt: FieldValue.serverTimestamp(),
    });
    console.log(`  ✓ created: "${opp.title}"`);
    created++;
  }

  console.log(`\nDone. Created: ${created}, Skipped: ${skipped}`);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
