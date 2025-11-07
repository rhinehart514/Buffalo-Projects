#!/usr/bin/env node
/**
 * Seed Example Projects Script
 *
 * Seeds 15 compelling example projects to the database to prevent empty state.
 * These projects showcase different stages, industries, and use cases.
 */

import { initializeApp } from "firebase/app";
import {
  collection,
  doc,
  getFirestore,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { nanoid } from "nanoid";

// Firebase config (using emulator or production)
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "demo-api-key",
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    "demo-buffalo.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-buffalo",
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    "demo-buffalo.appspot.com",
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "123456789",
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:123456789:web:abcdefghijk",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Connect to emulator if running locally
if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
  const { connectFirestoreEmulator } = await import("firebase/firestore");
  try {
    connectFirestoreEmulator(db, "localhost", 8080);
    console.log("📡 Connected to Firestore emulator\n");
  } catch (error) {
    console.log("⚠️  Could not connect to emulator, using production\n");
  }
}

// Example projects data
const exampleProjects = [
  {
    projectName: "WNY Food Rescue",
    oneLiner:
      "Connecting restaurants with excess food to community organizations",
    description:
      "Building a mobile platform to reduce food waste in Western New York by connecting restaurants, cafes, and grocery stores with food banks and community centers in real-time.",
    stage: "building",
    tags: ["Social Impact", "Food Tech", "Mobile App"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Local restaurants with excess prepared food; Food banks and community organizations serving food-insecure populations",
      valuePropositions:
        "Reduce food waste costs for restaurants; Provide fresh, quality food to those in need; Simple pickup coordination",
      channels:
        "Direct outreach to restaurant associations; Partnership with FeedMore WNY; Mobile app for coordination",
      customerRelationships:
        "Automated matching and notifications; Dedicated support for high-volume partners",
      revenueStreams:
        "Monthly subscription for restaurants ($49-199/mo based on volume); Grant funding for community expansion",
      keyResources:
        "Mobile development team; Food safety compliance expertise; Community partnerships",
      keyActivities:
        "Real-time matching algorithm; Food safety training; Community outreach",
      keyPartners:
        "FeedMore WNY; Buffalo Restaurant Alliance; Erie County Department of Health",
      costStructure:
        "Mobile app development and maintenance; Insurance and liability; Customer success team",
    },
  },
  {
    projectName: "SnowScore",
    oneLiner: "Real-time snow removal ratings for Buffalo neighborhoods",
    description:
      "Crowdsourced snow removal ratings to hold the city accountable and help residents make informed decisions about when to venture out during Buffalo winters.",
    stage: "testing",
    tags: ["Civic Tech", "Community", "Weather"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Buffalo residents tired of inconsistent snow removal; City planning department for accountability data",
      valuePropositions:
        "Know before you go - see which streets are plowed; Hold city accountable with public data; Community-powered accuracy",
      channels:
        "Social media during snow events; Local news partnerships; Community boards",
      customerRelationships:
        "Gamified reporting (points, badges); Weekly neighborhood leaderboards",
      revenueStreams:
        "Freemium model: Basic free, Premium analytics $4.99/winter; City data licensing for planning",
      keyResources:
        "Mobile app with GPS; Community moderators; Historical snow data",
      keyActivities:
        "User-generated street ratings; Data visualization; Community management",
      keyPartners: "Buffalo News; WGRZ Weather; Neighborhood associations",
      costStructure:
        "App development; Server costs for map data; Marketing during snow season",
    },
  },
  {
    projectName: "BuffaloMentor",
    oneLiner: "Speed dating for student entrepreneurs and experienced mentors",
    description:
      "Monthly events connecting UB and Buffalo State students with successful Buffalo entrepreneurs for structured 15-minute mentorship sessions.",
    stage: "launching",
    tags: ["Education", "Events", "Mentorship"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Student entrepreneurs seeking guidance; Successful entrepreneurs wanting to give back",
      valuePropositions:
        "Low-commitment mentorship format; Curated matches based on industry/stage; Build Buffalo's entrepreneurial network",
      channels:
        "University entrepreneurship centers; LinkedIn outreach to Buffalo founders; Word of mouth",
      customerRelationships:
        "Monthly themed events; Follow-up matching for successful connections; Alumni network building",
      revenueStreams:
        "Student tickets: $10 (covers food); Mentor sponsorships: $500-2000/event; University partnerships",
      keyResources:
        "Event venue (rotating Buffalo startups); Matching algorithm; Community managers",
      keyActivities:
        "Mentor recruitment and vetting; Student application review; Event coordination",
      keyPartners:
        "UB Blackstone LaunchPad; Buffalo State Entrepreneurship; 43North; Invest Buffalo Niagara",
      costStructure:
        "Venue and catering; Platform development; Marketing to students",
    },
  },
  {
    projectName: "CanalSide Studios",
    oneLiner:
      "Affordable podcast and video recording space in downtown Buffalo",
    description:
      "Professional recording studios available by the hour for Buffalo creators, from podcasters to course creators, without the $10k+ studio buildout.",
    stage: "launching",
    tags: ["Content", "Real Estate", "Creator Economy"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Local podcasters; YouTube creators; Online course instructors; Small businesses creating content",
      valuePropositions:
        "Professional quality without the investment; Downtown location near restaurants/parking; Technical support included",
      channels:
        "Buffalo creator Facebook groups; Partnership with local marketing agencies; Google Maps SEO",
      customerRelationships:
        "Membership tiers for regular users; Equipment training sessions; Community of creators",
      revenueStreams:
        "Hourly rentals: $50-100/hr; Monthly memberships: $300-800; Production services upsell",
      keyResources:
        "Studio space with soundproofing; Professional A/V equipment; Technical staff",
      keyActivities:
        "Studio booking management; Equipment maintenance; Creator community building",
      keyPartners:
        "Local marketing agencies; UB Communications department; Buffalo Podcasters Meetup",
      costStructure:
        "Commercial lease; Equipment depreciation; Staffing; Utilities and insurance",
    },
  },
  {
    projectName: "LakeEffect Coffee Co.",
    oneLiner: "Subscription coffee service featuring Buffalo-themed roasts",
    description:
      "Monthly coffee subscription celebrating Buffalo culture with roasts named after neighborhoods, delivered fresh from local roasters to your door.",
    stage: "idea",
    tags: ["E-commerce", "Food & Bev", "Subscription"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Buffalo expats who miss home; Local coffee enthusiasts; Corporate gifts for Buffalo businesses",
      valuePropositions:
        "Nostalgic connection to Buffalo; Support local roasters; Monthly discovery of neighborhood-themed blends",
      channels:
        "Instagram targeting Buffalo hashtags; Partnerships with Bills/Sabres fan groups; Local coffee shop retail",
      customerRelationships:
        "Monthly storytelling about each neighborhood; Customer roast voting; Referral program for expats",
      revenueStreams:
        "Subscription boxes: $25-40/month; One-time gift boxes; Corporate bulk orders",
      keyResources:
        "Relationships with 5+ local roasters; E-commerce platform; Neighborhood storytelling content",
      keyActivities:
        "Roast curation and theme development; Fulfillment and shipping; Community engagement",
      keyPartners:
        "Public Espresso; Overwinter Coffee; Tipico Coffee; Buffalo Rising (content)",
      costStructure:
        "Coffee procurement; Packaging and shipping; Marketing; E-commerce fees",
    },
  },
  {
    projectName: "Permit.ly",
    oneLiner: "Navigate Buffalo's permitting process without the headache",
    description:
      "Software platform that guides small businesses and contractors through Buffalo's complex permitting requirements with smart checklists and form assistance.",
    stage: "building",
    tags: ["GovTech", "SaaS", "Local Services"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Small contractors; Homeowners doing renovations; New restaurant owners; Event organizers",
      valuePropositions:
        "Know exactly what permits you need; Step-by-step guidance; Track application status; Avoid costly mistakes",
      channels:
        "SEO for 'Buffalo permits'; Partnerships with contractor supply stores; City hall referrals",
      customerRelationships:
        "Per-permit pricing (simple); Subscription for contractors (multiple projects); White-glove service for complex cases",
      revenueStreams:
        "Per-permit: $29-99; Contractor subscription: $99/mo; Consulting for complex projects: $500+",
      keyResources:
        "Database of Buffalo permit requirements; Relationships with city officials; Software development",
      keyActivities:
        "Maintaining up-to-date permit requirements; User experience optimization; Customer support",
      keyPartners:
        "Buffalo Permit Office; Local contractors associations; Real estate agents",
      costStructure:
        "Software development; Permit research and updates; Customer support; Marketing",
    },
  },
  {
    projectName: "Erie Street Eats",
    oneLiner: "Ghost kitchen marketplace for Buffalo's culinary talent",
    description:
      "Shared commercial kitchen space and delivery infrastructure helping Buffalo chefs launch food brands without the overhead of a full restaurant.",
    stage: "idea",
    tags: ["Food Tech", "Real Estate", "Marketplace"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Aspiring restaurant owners testing concepts; Personal chefs going direct-to-consumer; Catering businesses scaling up",
      valuePropositions:
        "Professional kitchen without $500k+ buildout; Shared delivery logistics; Built-in customer discovery through platform",
      channels:
        "Culinary school partnerships; Food truck owner outreach; Instagram food community",
      customerRelationships:
        "Kitchen time rental; Business coaching included; Chef community events",
      revenueStreams:
        "Kitchen rental by the hour; Percentage of delivery sales (15%); Storage fees",
      keyResources:
        "Commercial kitchen space meeting health codes; Delivery logistics partner; Marketing platform",
      keyActivities:
        "Kitchen scheduling and maintenance; Chef vetting and onboarding; Platform marketing",
      keyPartners:
        "Local delivery services; Erie Community College Culinary; Buffalo health department",
      costStructure:
        "Commercial real estate; Kitchen equipment and maintenance; Insurance; Platform development",
    },
  },
  {
    projectName: "Bison Badge",
    oneLiner:
      "Digital credentials for Buffalo's workforce development programs",
    description:
      "Platform for Buffalo's training programs to issue verifiable digital badges that employers actually trust and can quickly verify.",
    stage: "testing",
    tags: ["EdTech", "Workforce Dev", "Blockchain"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Workforce development programs; Employers hiring for skilled roles; Workers building portable credentials",
      valuePropositions:
        "Verifiable skills credentials; Standardized across Buffalo programs; Easy employer verification",
      channels:
        "Direct sales to workforce programs; Employer HR partnerships; Workforce board connections",
      customerRelationships:
        "Training program partnerships; Employer self-service portal; Worker support",
      revenueStreams:
        "Per-learner licensing to training programs: $5-15/badge; Employer verification API: $500/mo",
      keyResources:
        "Blockchain-based credentialing platform; Relationships with training programs; Employer network",
      keyActivities:
        "Platform development and maintenance; Training program onboarding; Employer outreach",
      keyPartners:
        "Buffalo Employment and Training Center; Goodwill; Buffalo Manufacturing Works; Local employers",
      costStructure:
        "Platform development; Blockchain infrastructure; Sales and support",
    },
  },
  {
    projectName: "WinterMarket",
    oneLiner: "Year-round farmers market with heated vendor spaces",
    description:
      "Indoor/outdoor hybrid market keeping Buffalo's local food system thriving through winter months with heated vendor pods and community gathering space.",
    stage: "idea",
    tags: ["Food", "Real Estate", "Community"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Local farmers needing year-round revenue; Buffalo residents wanting local food in winter; Food entrepreneurs testing products",
      valuePropositions:
        "Support local farmers year-round; Fresh food through winter; Community gathering space; Vendor incubation",
      channels:
        "Summer farmers market partnerships; Local food Facebook groups; Press coverage",
      customerRelationships:
        "Vendor memberships; Customer loyalty programs; Winter events calendar",
      revenueStreams:
        "Vendor stall fees: $100-300/market day; Customer memberships: $50/year benefits; Event space rental",
      keyResources:
        "Indoor/outdoor facility; Heated modular pods; Event/community space; Parking",
      keyActivities:
        "Vendor recruitment and coordination; Facilities management; Event programming",
      keyPartners:
        "Massachusetts Avenue Project; Local farms; Community Foundation; Real estate developer",
      costStructure:
        "Real estate/lease; Heating and utilities; Infrastructure; Marketing; Staff",
    },
  },
  {
    projectName: "BillsMafia Fit",
    oneLiner:
      "Fitness app that turns Bills game stress into workout motivation",
    description:
      "Gamified fitness app for Bills fans - do burpees when the defense gets a stop, planks during commercial breaks, and earn badges for season-long consistency.",
    stage: "building",
    tags: ["Health & Fitness", "Sports", "Mobile App"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Bills fans who want to be more active; Parents making game-watching active for kids; Bills Mafia social fitness groups",
      valuePropositions:
        "Turn game stress into fitness; Social challenges with other fans; Make couch time active time",
      channels:
        "Bills subreddit; Twitter/X during games; Partnership with Bills training camp; Buffalo gyms",
      customerRelationships:
        "Weekly game workout plans; Fan leaderboards; Social sharing of results",
      revenueStreams:
        "Freemium: Free basic, Premium $4.99/month or $39/year; Team/gym group licenses",
      keyResources:
        "Mobile app development; Game situation data feed; Community management",
      keyActivities:
        "Workout programming tied to game scenarios; Social features development; Marketing to Bills fans",
      keyPartners:
        "Bills fan podcasts; Local gyms; Buffalo fitness influencers",
      costStructure:
        "App development and maintenance; NFL data licensing (if needed); Marketing; Server costs",
    },
  },
  {
    projectName: "Allentown Art Walks",
    oneLiner: "Self-guided art gallery walking tours via mobile app",
    description:
      "Mobile app creating curated walking tours of Allentown and Elmwood Village galleries with artist stories, optimal routes, and insider tips.",
    stage: "testing",
    tags: ["Tourism", "Arts", "Mobile App"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Tourists visiting Buffalo; Locals exploring their city; Date night seekers; Art students",
      valuePropositions:
        "Discover hidden galleries; Learn artist stories; Optimal walking routes; Know before you go (hours, parking)",
      channels:
        "Visit Buffalo partnership; Hotel concierge recommendations; Airbnb Experiences; Local artist promotion",
      customerRelationships:
        "Monthly new tours; User-generated tour option; Art event notifications",
      revenueStreams:
        "Freemium: 1 free tour, $2.99 per additional; Tourist pass: $9.99/weekend; Gallery sponsorships",
      keyResources:
        "Gallery relationships; Content about artists/galleries; Mobile app; GPS routing",
      keyActivities:
        "Gallery content creation; Tour curation; App updates; Artist interviews",
      keyPartners:
        "Allentown Association; Galleries; Visit Buffalo; Local artists",
      costStructure: "App development; Content creation; Marketing; Hosting",
    },
  },
  {
    projectName: "BuffaloBuilds",
    oneLiner: "Marketplace connecting homeowners with vetted local contractors",
    description:
      "Platform solving Buffalo's contractor trust problem - verified local contractors, transparent pricing, and escrow-protected payments for home improvement projects.",
    stage: "building",
    tags: ["Marketplace", "Home Services", "FinTech"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Homeowners needing repairs/renovations; Reliable contractors wanting quality clients; Real estate investors",
      valuePropositions:
        "Vetted contractors only; Payment protection; Project management tools; Fair pricing transparency",
      channels:
        "Google Ads for 'Buffalo contractors'; Neighborhood Facebook groups; Real estate agent partnerships",
      customerRelationships:
        "Homeowner platform access; Contractor leads and tools; Dispute resolution",
      revenueStreams:
        "Contractor lead fees: $25-100/lead; Transaction fee: 5% of project; Premium contractor memberships: $99/mo",
      keyResources:
        "Contractor vetting process; Payment escrow system; Customer support team",
      keyActivities:
        "Contractor onboarding and verification; Lead matching; Platform development; Trust and safety",
      keyPartners:
        "Better Business Bureau; Contractor supply stores; Real estate agents; Insurance providers",
      costStructure:
        "Platform development; Contractor vetting; Payment processing; Marketing; Support",
    },
  },
  {
    projectName: "SnowBird Storage",
    oneLiner: "Seasonal storage for Buffalo residents who winter elsewhere",
    description:
      "Full-service storage for Buffalo's snowbirds - we pick up, store, and deliver back your seasonal items so you can travel lighter.",
    stage: "launching",
    tags: ["Logistics", "Real Estate", "Services"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Affluent retirees wintering in Florida; Seasonal residents; Downsizers needing flexible storage",
      valuePropositions:
        "Door-to-door service; Item-level inventory with photos; Climate-controlled; Insurance included",
      channels:
        "Direct mail to high-value ZIP codes; Partnership with senior communities; Real estate agent referrals",
      customerRelationships:
        "White-glove service; Seasonal schedule management; Concierge add-ons (mail forwarding)",
      revenueStreams:
        "Seasonal storage: $500-2000/season based on volume; Pickup/delivery: $100-200 per trip",
      keyResources:
        "Storage facility; Pickup/delivery team and vehicles; Inventory management software",
      keyActivities:
        "Customer coordination; Pickup/delivery logistics; Storage management; Insurance",
      keyPartners:
        "Moving companies; Insurance providers; Senior communities; Real estate agents",
      costStructure:
        "Storage facility lease/purchase; Vehicles and fuel; Labor; Insurance; Software",
    },
  },
  {
    projectName: "Rust Belt Residency",
    oneLiner: "Remote work program attracting talent to Buffalo",
    description:
      "6-month remote work program offering relocation assistance, workspace, and community for remote workers considering a move to Buffalo.",
    stage: "idea",
    tags: ["Economic Development", "Remote Work", "Community"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Remote workers in expensive cities; Digital nomads; Companies offering relocation packages",
      valuePropositions:
        "Test Buffalo before committing; Built-in professional community; Coworking space included; City exploration support",
      channels:
        "Remote work job boards; Twitter/X remote work community; Tech company HR partnerships; Nomad List",
      customerRelationships:
        "Cohort-based program; Alumni network; Career support; Buffalo ambassador training",
      revenueStreams:
        "Participant program fee: $500/6mo; Corporate sponsorships: $5k-25k; Economic development grants",
      keyResources:
        "Coworking partnerships; Housing partnerships; Community coordinators; Buffalo guides/programming",
      keyActivities:
        "Participant recruitment and selection; Housing coordination; Community programming; Impact measurement",
      keyPartners:
        "Invest Buffalo Niagara; CoworkBuffalo; Property managers; Local employers; 43North",
      costStructure:
        "Program operations staff; Housing subsidies; Coworking space; Events; Marketing",
    },
  },
  {
    projectName: "Canal District Cold Brew",
    oneLiner: "Locally-made cold brew sold through Buffalo's office buildings",
    description:
      "Office-delivered cold brew coffee program featuring Buffalo roasters, reducing single-use cups and supporting local businesses.",
    stage: "testing",
    tags: ["Food & Bev", "B2B", "Sustainability"],
    buffaloAffiliated: true,
    bmcData: {
      customerSegments:
        "Office buildings wanting to upgrade break rooms; Companies with sustainability goals; Co-working spaces",
      valuePropositions:
        "Better coffee than Keurig pods; Support local roasters; Reduce waste; Easy office perk",
      channels:
        "Direct outreach to office managers; Commercial real estate broker partnerships; LinkedIn targeting Buffalo HR",
      customerRelationships:
        "Weekly delivery service; Seasonal flavor changes; Free equipment (kegs, tap systems)",
      revenueStreams:
        "Per-employee monthly subscription: $15-25; Equipment rental fee (if customer-owned)",
      keyResources:
        "Cold brew production facility; Keg inventory; Delivery vehicles and staff; Roaster partnerships",
      keyActivities:
        "Cold brew production; Delivery logistics; Equipment maintenance; Sales and account management",
      keyPartners:
        "Local coffee roasters; Commercial real estate firms; Sustainability consultants",
      costStructure:
        "Production facility; Coffee beans; Kegs and equipment; Delivery labor; Sales and marketing",
    },
  },
];

function generateWorkspaceCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // No confusing chars
  let code = "BUF-";
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function generateSlug(projectName) {
  return projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function seedProjects() {
  console.log("🌱 Starting to seed example projects...\n");

  const exampleUserId = "example-user-" + nanoid(10);
  const baseTimestamp = Timestamp.now();

  let seededCount = 0;
  let skippedCount = 0;

  for (const [index, projectData] of exampleProjects.entries()) {
    const workspaceId = "example-" + nanoid(10);
    const code = generateWorkspaceCode();
    const slug = generateSlug(projectData.projectName);

    // Calculate timestamp (spread across last 30 days)
    const daysAgo = Math.floor((index / exampleProjects.length) * 30);
    const publishedAt = new Timestamp(
      baseTimestamp.seconds - daysAgo * 24 * 60 * 60,
      baseTimestamp.nanoseconds,
    );

    const workspace = {
      id: workspaceId,
      code,
      ownerId: exampleUserId,
      projectName: projectData.projectName,
      description: projectData.description,
      oneLiner: projectData.oneLiner,
      stage: projectData.stage,
      tags: projectData.tags,
      buffaloAffiliated: projectData.buffaloAffiliated,
      isPublic: true,
      slug,
      createdAt: publishedAt,
      lastModified: publishedAt,
      publishedAt,
      bmcData: projectData.bmcData,
      journal: [],
      documents: [],
      versions: [],
      pivots: [],
      chatMessages: [],
      contextNotes: [],
      asks: [],
    };

    const publicProject = {
      id: workspaceId,
      slug,
      projectName: projectData.projectName,
      oneLiner: projectData.oneLiner,
      description: projectData.description,
      stage: projectData.stage,
      tags: projectData.tags,
      buffaloAffiliated: projectData.buffaloAffiliated,
      problem: projectData.bmcData.valuePropositions,
      solution: projectData.bmcData.valuePropositions,
      targetAudience: projectData.bmcData.customerSegments,
      ownerId: exampleUserId,
      ownerDisplayName: "Buffalo Example Project",
      publishedAt,
      lastModified: publishedAt,
      viewCount: Math.floor(Math.random() * 100),
      commentCount: 0,
      pivotCount: 0,
    };

    try {
      // Write to workspaces collection
      await setDoc(doc(db, "workspaces", workspaceId), workspace);

      // Write to public_projects collection
      await setDoc(doc(db, "public_projects", workspaceId), publicProject);

      seededCount++;
      console.log(`✅ Seeded: ${projectData.projectName} (${code})`);
    } catch (error) {
      skippedCount++;
      console.error(
        `❌ Failed to seed ${projectData.projectName}:`,
        error.message,
      );
    }
  }

  console.log(`\n🎉 Seeding complete!`);
  console.log(`   ✅ Seeded: ${seededCount} projects`);
  console.log(`   ❌ Skipped: ${skippedCount} projects`);
  console.log(`\nThese projects will now appear in the /projects gallery.`);
}

// Run the script
seedProjects()
  .then(() => {
    console.log("\n✨ All done! Check your app.");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n💥 Error seeding projects:", error);
    process.exit(1);
  });
