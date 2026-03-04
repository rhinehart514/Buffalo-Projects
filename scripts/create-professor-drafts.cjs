#!/usr/bin/env node

/**
 * Create Gmail drafts for SoM professor outreach.
 *
 * Saves one personalized draft per professor into your Gmail Drafts folder
 * with marketing PDFs attached. Review and send each one manually.
 *
 * Usage:
 *   node scripts/create-professor-drafts.cjs            # all professors
 *   node scripts/create-professor-drafts.cjs --dry-run   # preview without creating drafts
 *
 * Requires SMTP_USER and SMTP_PASS (Gmail app password) in .env.local
 */

const nodemailer = require("nodemailer");
const Imap = require("imap");
const path = require("path");
const fs = require("fs");

// ── Load .env.local ──────────────────────────────────────────────────
const envPath = path.resolve(__dirname, "../.env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match) process.env[match[1].trim()] = match[2].trim();
  }
}

// UB Outlook credentials (Microsoft 365)
const user = process.env.UB_EMAIL || "jwrhineh@buffalo.edu";
const pass = process.env.UB_PASSWORD;
if (!pass) {
  console.error("UB_PASSWORD must be set in .env.local");
  process.exit(1);
}

const dryRun = process.argv.includes("--dry-run");

// ── PDF Attachments ──────────────────────────────────────────────────
const SLIDES_DIR = path.resolve(__dirname, "../public/slides");
const pdfFiles = [
  "buffalo-projects-one-pager.pdf",
  "buffalo-projects-info-session.pdf",
  "buffalo-projects-presentation-deck.pdf",
];

const attachments = pdfFiles
  .map((f) => ({ filename: f, path: path.join(SLIDES_DIR, f) }))
  .filter((a) => fs.existsSync(a.path));

console.log(`\nAttaching ${attachments.length} PDFs: ${pdfFiles.join(", ")}\n`);

// ── Faculty List ─────────────────────────────────────────────────────
const PROFESSORS = [
  // Management Science and Systems
  { name: "Professor Amo", email: "lccasey@buffalo.edu", dept: "MSS" },
  { name: "Professor Burris", email: "cburris2@buffalo.edu", dept: "MSS" },
  { name: "Professor Castellani", email: "vacastel@buffalo.edu", dept: "MSS" },
  { name: "Professor Cichocki", email: "diannaci@buffalo.edu", dept: "MSS" },
  { name: "Professor Cleary", email: "kpcleary@buffalo.edu", dept: "MSS" },
  { name: "Professor Dutta", email: "haimonti@buffalo.edu", dept: "MSS" },
  { name: "Professor Falahati", email: "armanfal@buffalo.edu", dept: "MSS" },
  { name: "Professor Gaia", email: "joanaalu@buffalo.edu", dept: "MSS" },
  { name: "Professor Hunt", email: "kylehunt@buffalo.edu", dept: "MSS" },
  { name: "Professor Katerinsky", email: "aak29@buffalo.edu", dept: "MSS" },
  { name: "Professor Murray", email: "djmurray@buffalo.edu", dept: "MSS" },
  { name: "Professor Ramesh", email: "rramesh@buffalo.edu", dept: "MSS" },
  { name: "Professor Sellitto", email: "dmsellit@buffalo.edu", dept: "MSS" },
  { name: "Professor Sharman", email: "rsharman@buffalo.edu", dept: "MSS" },
  { name: "Professor Shi", email: "jshi36@buffalo.edu", dept: "MSS" },
  { name: "Professor Smith", email: "sdsmith4@buffalo.edu", dept: "MSS" },
  { name: "Professor Tang", email: "shaojiet@buffalo.edu", dept: "MSS" },

  // Operations Management and Strategy
  { name: "Professor Iyer", email: "aviyer@buffalo.edu", dept: "OMS" },
  { name: "Professor Krupski", email: "mkrupski@buffalo.edu", dept: "OMS" },
  { name: "Professor Krzan", email: "celineke@buffalo.edu", dept: "OMS" },
  { name: "Professor Lin", email: "mgtfewtl@buffalo.edu", dept: "OMS" },
  { name: "Professor Murdock", email: "murdock2@buffalo.edu", dept: "OMS" },
  { name: "Professor Nandkumar", email: "nandkum2@buffalo.edu", dept: "OMS" },
  { name: "Professor Neubert", email: "raneuber@buffalo.edu", dept: "OMS" },
  { name: "Professor Pakiman", email: "parshanp@buffalo.edu", dept: "OMS" },
  { name: "Professor Ptak", email: "stptak@buffalo.edu", dept: "OMS" },
  { name: "Professor Rout", email: "arout@buffalo.edu", dept: "OMS" },
  { name: "Professor Saxton", email: "toddsaxt@buffalo.edu", dept: "OMS" },
  { name: "Professor Simpson", email: "nsimpson@buffalo.edu", dept: "OMS" },
  { name: "Professor Sohoni", email: "milindso@buffalo.edu", dept: "OMS" },
  { name: "Professor Sul", email: "inkisul@buffalo.edu", dept: "OMS" },
  { name: "Professor Suresh", email: "ncsuresh@buffalo.edu", dept: "OMS" },
  { name: "Professor Vedantam", email: "adityave@buffalo.edu", dept: "OMS" },
  { name: "Professor Wang", email: "cxwang@buffalo.edu", dept: "OMS" },
  { name: "Professor Wei", email: "mcwei@buffalo.edu", dept: "OMS" },

  // Marketing
  { name: "Professor Dick", email: "mgtdick@buffalo.edu", dept: "MKT" },
  { name: "Professor Du", email: "shaoyind@buffalo.edu", dept: "MKT" },
  { name: "Professor Gauri", email: "dkgauri@buffalo.edu", dept: "MKT" },
  { name: "Professor Goswami", email: "goswami4@buffalo.edu", dept: "MKT" },
  { name: "Professor Hennessy", email: "jphennes@buffalo.edu", dept: "MKT" },
  { name: "Professor Kar", email: "wreetabr@buffalo.edu", dept: "MKT" },
  { name: "Professor Lakshmanan", email: "alakshma@buffalo.edu", dept: "MKT" },
  { name: "Professor Lindsey", email: "clindsey@buffalo.edu", dept: "MKT" },
  { name: "Professor Saxton", email: "mksaxton@buffalo.edu", dept: "MKT" },

  // Organization and Human Resources
  { name: "Professor Balkundi", email: "balkundi@buffalo.edu", dept: "OHR" },
  { name: "Professor Bezrukova", email: "ybezruko@buffalo.edu", dept: "OHR" },
  { name: "Professor Emerson", email: "cherylem@buffalo.edu", dept: "OHR" },
  { name: "Professor Grijalva", email: "ejgrijal@buffalo.edu", dept: "OHR" },
  {
    name: "Professor Goya-Tocchetto",
    email: "dgoyatoc@buffalo.edu",
    dept: "OHR",
  },
  { name: "Professor Kameny", email: "mkameny@buffalo.edu", dept: "OHR" },
  { name: "Professor Kraimer", email: "mkraimer@buffalo.edu", dept: "OHR" },
  { name: "Professor Lemoine", email: "jlemoine@buffalo.edu", dept: "OHR" },
  { name: "Professor Liebel", email: "dtliebel@buffalo.edu", dept: "OHR" },
  { name: "Professor O'Mally", email: "aishaoma@buffalo.edu", dept: "OHR" },
  { name: "Professor Rogers", email: "marogers@buffalo.edu", dept: "OHR" },
  { name: "Professor Seibert", email: "seibert3@buffalo.edu", dept: "OHR" },
  {
    name: "Professor Siaw-Asamoah",
    email: "dasamoah@buffalo.edu",
    dept: "OHR",
  },
  { name: "Professor Tu", email: "minhsuan@buffalo.edu", dept: "OHR" },
  { name: "Professor Tussing", email: "dtussing@buffalo.edu", dept: "OHR" },

  // Finance
  { name: "Professor Brace", email: "mbrace@buffalo.edu", dept: "FIN" },
  { name: "Professor Chung", email: "keechung@buffalo.edu", dept: "FIN" },
  { name: "Professor Ehrlich", email: "mgtehrl@buffalo.edu", dept: "FIN" },
  { name: "Professor Fotak", email: "veljkofo@buffalo.edu", dept: "FIN" },
  { name: "Professor Huh", email: "swhuh@buffalo.edu", dept: "FIN" },
  { name: "Professor Jiang", email: "fjiang6@buffalo.edu", dept: "FIN" },
  { name: "Professor Laing", email: "scottlai@buffalo.edu", dept: "FIN" },
  { name: "Professor Lin", email: "lucalin@buffalo.edu", dept: "FIN" },
  { name: "Professor Roesch", email: "drosch@buffalo.edu", dept: "FIN" },
  { name: "Professor Streltsov", email: "artemstr@buffalo.edu", dept: "FIN" },
  { name: "Professor Suchak", email: "suchak@buffalo.edu", dept: "FIN" },
  { name: "Professor Tiu", email: "ctiu@buffalo.edu", dept: "FIN" },
  { name: "Professor Wu", email: "chunchiw@buffalo.edu", dept: "FIN" },
  { name: "Professor Wu", email: "szuyinwu@buffalo.edu", dept: "FIN" },

  // Accounting and Law
  { name: "Professor Bartula", email: "bbartula@buffalo.edu", dept: "ACCT" },
  { name: "Professor Dambra", email: "mjdambra@buffalo.edu", dept: "ACCT" },
  { name: "Professor Draves", email: "mldraves@buffalo.edu", dept: "ACCT" },
  { name: "Professor Gu", email: "fgu@buffalo.edu", dept: "ACCT" },
  { name: "Professor Hibschweiler", email: "ah33@buffalo.edu", dept: "ACCT" },
  { name: "Professor Hu", email: "rmhu@buffalo.edu", dept: "ACCT" },
  { name: "Professor Khavis", email: "jakhavis@buffalo.edu", dept: "ACCT" },
  { name: "Professor Nguyen", email: "phuongng@buffalo.edu", dept: "ACCT" },
  { name: "Professor Paladino", email: "kpaladin@buffalo.edu", dept: "ACCT" },
  { name: "Professor Salzman", email: "msalzman@buffalo.edu", dept: "ACCT" },
  { name: "Professor Suk", email: "inhosuk@buffalo.edu", dept: "ACCT" },
  { name: "Professor Szerwo", email: "bszerwo@buffalo.edu", dept: "ACCT" },
  { name: "Professor Tarrant", email: "iantarra@buffalo.edu", dept: "ACCT" },
  { name: "Professor Xu", email: "wxu4@buffalo.edu", dept: "ACCT" },

  // Centers / Leadership
  { name: "Professor Argentine", email: "sla4@buffalo.edu", dept: "CTR" },
  { name: "Professor Ulbrich", email: "tulbrich@buffalo.edu", dept: "CTR" },
];

// ── Email Builder ────────────────────────────────────────────────────
const from = `"Jacob Rhinehart" <jwrhineh@buffalo.edu>`;
const subject = "Free student builder program — Buffalo Projects";

function buildEmail(prof) {
  const text = `Hi ${prof.name},

My name is Jacob Rhinehart — I'm a UB student and former Panasci finalist, and I'm launching Buffalo Projects this spring: a free, 5-week program where students build something real using AI tools and present at Demo Day in April with investors and local founders in the room.

It's not just for students starting companies. It's for anyone who wants to differentiate themselves — a startup, a workflow, a community tool, anything real they can point to. In a market where a degree alone isn't enough anymore, that's what actually sets students apart.

If you'd be open to sharing this with your students, I'd be really grateful. I'd also love to come speak in a class if that's ever something you'd be interested in — happy to answer any questions and work around whatever works best for you.

I've attached our program overview materials for reference.

Applications close March 15. buffaloprojects.com

Jacob Rhinehart`;

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:15px;line-height:1.6;color:#1a1a1a;">
  <div style="max-width:600px;margin:0 auto;padding:24px;">
    <p>Hi ${prof.name},</p>

    <p>My name is Jacob Rhinehart &mdash; I'm a UB student and former Panasci finalist, and I'm launching <strong>Buffalo Projects</strong> this spring: a free, 5-week program where students build something real using AI tools and present at Demo Day in April with investors and local founders in the room.</p>

    <p>It's not just for students starting companies. It's for anyone who wants to differentiate themselves &mdash; a startup, a workflow, a community tool, anything real they can point to. In a market where a degree alone isn't enough anymore, that's what actually sets students apart.</p>

    <p>If you'd be open to sharing this with your students, I'd be really grateful. I'd also love to come speak in a class if that's ever something you'd be interested in &mdash; happy to answer any questions and work around whatever works best for you.</p>

    <p>I've attached our program overview materials for reference.</p>

    <p>Applications close March 15. <a href="https://buffaloprojects.com" style="color:#0070f3;text-decoration:none;">buffaloprojects.com</a></p>

    <p>Jacob Rhinehart</p>
  </div>
</body>
</html>`;

  return { from, to: prof.email, subject, text, html, attachments };
}

// ── IMAP Draft Saver ─────────────────────────────────────────────────
function buildRawEmail(mailOptions) {
  return new Promise((resolve, reject) => {
    const mail = new (require("nodemailer/lib/mail-composer"))(mailOptions);
    mail.compile().build((err, message) => {
      if (err) reject(err);
      else resolve(message);
    });
  });
}

function openImap() {
  return new Promise((resolve, reject) => {
    const imap = new Imap({
      user,
      password: pass,
      host: "outlook.office365.com",
      port: 993,
      tls: true,
      tlsOptions: { rejectUnauthorized: false },
    });
    imap.once("ready", () => resolve(imap));
    imap.once("error", reject);
    imap.connect();
  });
}

function appendDraft(imap, rawEmail) {
  return new Promise((resolve, reject) => {
    imap.append(rawEmail, { mailbox: "Drafts", flags: ["\\Draft"] }, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

// ── Main ─────────────────────────────────────────────────────────────
async function main() {
  console.log(`\n📋 ${PROFESSORS.length} professors queued`);
  console.log(`📎 ${attachments.length} PDFs attached per email`);

  if (dryRun) {
    console.log("\n🔍 DRY RUN — previewing drafts:\n");
    for (const prof of PROFESSORS) {
      console.log(
        `  ${prof.name.padEnd(30)} ${prof.email.padEnd(30)} [${prof.dept}]`,
      );
    }
    console.log(`\nTotal: ${PROFESSORS.length} drafts would be created.\n`);
    return;
  }

  console.log("\nConnecting to Gmail IMAP...");
  const imap = await openImap();
  console.log("Connected.\n");

  let created = 0;
  let failed = 0;

  for (const prof of PROFESSORS) {
    try {
      const mailOptions = buildEmail(prof);
      const rawEmail = await buildRawEmail(mailOptions);
      await appendDraft(imap, rawEmail);
      created++;
      console.log(`  ✓ ${prof.name.padEnd(30)} → ${prof.email}`);
    } catch (err) {
      failed++;
      console.error(`  ✗ ${prof.name.padEnd(30)} → ${err.message}`);
    }
  }

  imap.end();

  console.log(`\n✅ Done! ${created} drafts created, ${failed} failed.`);
  console.log("Open Gmail → Drafts to review and send each one.\n");
}

main().catch((err) => {
  console.error("Fatal:", err.message);
  process.exit(1);
});
