#!/usr/bin/env node
// Is buffaloprojects.com mail still in good standing? Reads public DNS and the
// .com registry and exits 1 when something that keeps the contact address
// working or the site's mail trusted has drifted. Read-only, no credentials.
//
//   node scripts/check-mail.mjs   one line per check, exit 1 on red
//
// What it guards:
// - hi@ (and every other apex address) arrives only while the apex MX points
//   at Cloudflare Email Routing and SPF says so, once.
// - Forwarded mail stays trusted while Cloudflare's DKIM key and a DMARC
//   policy are published.
// - The site's own mail (Resend, on mail.) keeps its DKIM key and bounce path.
// - The domain itself is renewed well before it lapses.
// See docs/operations.md#mail-alarm.

import { Resolver } from "node:dns/promises";
import { pathToFileURL } from "node:url";

const DOMAIN = "buffaloprojects.com";
/** Red this many days before the registration expires, so renewal has time. */
const EXPIRY_WARN_DAYS = 60;

const resolver = new Resolver();
resolver.setServers(["1.1.1.1", "8.8.8.8"]);

const txt = async (name) => {
  try {
    return (await resolver.resolveTxt(name)).map((parts) => parts.join(""));
  } catch {
    return [];
  }
};
const mx = async (name) => {
  try {
    // A null MX ("." per RFC 7505) means "takes no mail", same as none.
    return (await resolver.resolveMx(name)).map((r) => r.exchange.toLowerCase()).filter(Boolean);
  } catch {
    return [];
  }
};

/** Each check returns null when healthy, or the reason and fix when not. */
export const CHECKS = [
  {
    name: "apex MX is Cloudflare Email Routing",
    async run() {
      const hosts = await mx(DOMAIN);
      if (hosts.length === 0) return "no MX records: hi@ bounces. Re-enable Email Routing in Cloudflare.";
      const stray = hosts.filter((h) => !h.endsWith(".mx.cloudflare.net"));
      return stray.length ? `MX also points at ${stray.join(", ")}: mail splits between providers. Remove them.` : null;
    },
  },
  {
    name: "apex SPF is one record that includes Cloudflare",
    async run() {
      const spf = (await txt(DOMAIN)).filter((t) => t.startsWith("v=spf1"));
      if (spf.length !== 1) return `${spf.length} SPF records: receivers need exactly one.`;
      return spf[0].includes("include:_spf.mx.cloudflare.net") ? null : `SPF lacks include:_spf.mx.cloudflare.net: "${spf[0]}"`;
    },
  },
  {
    name: "Cloudflare forwarding DKIM key is published",
    async run() {
      const keys = await txt(`cf2024-1._domainkey.${DOMAIN}`);
      return keys.some((k) => k.includes("p=")) ? null : "cf2024-1._domainkey is missing: forwarded mail loses its signature.";
    },
  },
  {
    name: "DMARC policy is published",
    async run() {
      const dmarc = (await txt(`_dmarc.${DOMAIN}`)).filter((t) => t.startsWith("v=DMARC1"));
      return dmarc.length === 1 ? null : `${dmarc.length} DMARC records at _dmarc.${DOMAIN}: publish exactly one.`;
    },
  },
  {
    name: "site mail (Resend on mail.) keeps DKIM and bounce path",
    async run() {
      const dkim = await txt(`resend._domainkey.mail.${DOMAIN}`);
      const bounce = await mx(`send.mail.${DOMAIN}`);
      if (!dkim.some((k) => k.includes("p="))) return "resend._domainkey.mail is missing: site email fails DKIM.";
      return bounce.length ? null : "send.mail has no MX: Resend can't take bounces, which hurts sending reputation.";
    },
  },
  {
    name: `registration renewed more than ${EXPIRY_WARN_DAYS} days out`,
    async run() {
      const res = await fetch(`https://rdap.verisign.com/com/v1/domain/${DOMAIN}`, { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) return `registry lookup answered ${res.status}.`;
      const body = await res.json();
      const expiry = body.events?.find((e) => e.eventAction === "expiration")?.eventDate;
      if (!expiry) return "registry gave no expiration date.";
      const days = Math.floor((Date.parse(expiry) - Date.now()) / 86_400_000);
      return days > EXPIRY_WARN_DAYS
        ? null
        : `expires ${expiry.slice(0, 10)} (${days} days). Renew at the registrar and check it has a card for auto-renew.`;
    },
  },
];

async function main() {
  let red = 0;
  for (const check of CHECKS) {
    let problem;
    try {
      problem = await check.run();
    } catch (error) {
      problem = `check crashed: ${error instanceof Error ? error.message : String(error)}`;
    }
    if (problem) red += 1;
    console.log(`${problem ? "RED " : "ok  "} ${check.name}${problem ? `: ${problem}` : ""}`);
  }
  process.exitCode = red ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
