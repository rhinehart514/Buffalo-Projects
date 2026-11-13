// What a pasted key or token may be, checked before anything is stored or sent
// anywhere. Pure and client-safe. A secret never appears in a message here.

import type { ConnectionProvider } from "@buffalo/schema";

export type CredentialCheck =
  | { readonly ok: true; readonly secret: string; readonly hint: string }
  | { readonly ok: false; readonly why: string };

const STRIPE_RESTRICTED = /^rk_(live|test)_[A-Za-z0-9]{16,}$/;
const VERCEL_TOKEN = /^[A-Za-z0-9_-]{20,256}$/;

/** The last four characters, enough to tell one key from another. */
function ending(secret: string): string {
  return `…${secret.slice(-4)}`;
}

function checkStripe(secret: string): CredentialCheck {
  if (/^sk_(live|test)_/.test(secret)) {
    return {
      ok: false,
      why: "That is a secret key. It can move money and change your Stripe account, and Buffalo Projects only needs to read. In Stripe, make a restricted key (it starts with rk_) with read access to Charges and Subscriptions, and paste that.",
    };
  }
  if (/^pk_(live|test)_/.test(secret)) {
    return {
      ok: false,
      why: "That is a publishable key, which can't read your sales. Make a restricted key (it starts with rk_) with read access to Charges and Subscriptions.",
    };
  }
  if (!STRIPE_RESTRICTED.test(secret)) {
    return {
      ok: false,
      why: "That doesn't look like a Stripe restricted key. It starts with rk_live_ or rk_test_.",
    };
  }
  return {
    ok: true,
    secret,
    hint: `${secret.startsWith("rk_live") ? "live" : "test"} key ${ending(secret)}`,
  };
}

function checkVercel(secret: string): CredentialCheck {
  if (!VERCEL_TOKEN.test(secret)) {
    return {
      ok: false,
      why: "That doesn't look like a Vercel access token. Make one under Account Settings, Tokens, and paste it whole.",
    };
  }
  return { ok: true, secret, hint: `token ${ending(secret)}` };
}

export function checkCredential(
  provider: ConnectionProvider,
  raw: string,
): CredentialCheck {
  const secret = raw.trim();
  if (!secret) {
    return { ok: false, why: "Paste the key first." };
  }
  return provider === "stripe" ? checkStripe(secret) : checkVercel(secret);
}
