/*
 * Hosts where many people each have a page: Instagram, Facebook, TikTok,
 * Linktree and the like. On these the page is the address, never the host, so
 * one project's page can't hold everyone else's. Pure.
 */

/** Other names a service answers at, each with the one its pages are kept under. */
const SAME_HOST = new Map(
  Object.entries({
    "instagr.am": "instagram.com",
    "fb.com": "facebook.com",
    "twitter.com": "x.com",
    "threads.net": "threads.com",
    "youtube-nocookie.com": "youtube.com",
    "telegram.me": "t.me",
    "discordapp.com": "discord.com",
    "music.youtube.com": "youtube.com",
    "eventbrite.ca": "eventbrite.com",
    "eventbrite.co.uk": "eventbrite.com",
  }),
);

/** Services that also answer at a language or device name of theirs (es-la.facebook.com, ca.linkedin.com). */
const ANY_SUBDOMAIN = [
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "pinterest.com",
  "threads.com",
  "x.com",
];

type Page = string | null;
interface Place {
  /** The parts of the path, as written. */
  readonly parts: readonly string[];
  readonly query: URLSearchParams;
}

const low = (value: string | undefined) => value?.toLowerCase() ?? null;

/** A page named by its first part: a handle, in any case, with anything after it. */
const handle =
  (...notPages: readonly string[]) =>
  ({ parts }: Place): Page => {
    const name = low(parts[0]);
    return name && !notPages.includes(name) ? name : null;
  };

/** A page named by what follows one of these words: /company/elmwood, /biz/elmwood. */
const under =
  (...words: readonly string[]) =>
  (place: Place): Page => {
    const at = place.parts.findIndex((part) =>
      words.includes(part.toLowerCase()),
    );
    const name = low(place.parts[at + 1]);
    return at >= 0 && name
      ? `${low(place.parts[at])}/${name}`
      : asWritten(place);
  };

/** Anything else on a shared host: its path as written, since a code in one can differ by case alone. */
function asWritten({ parts }: Place): Page {
  return parts.length ? parts.join("/") : null;
}

/** An account number, alone or at the end of a name: "Elmwood-Bakery-100064512345678". */
const numbered = (part: string | undefined) =>
  /(?:^|-)(\d{9,})$/u.exec(part ?? "")?.[1] ?? null;

function facebook({ parts, query }: Place): Page {
  const first = low(parts[0]);
  if (!first) {
    return null;
  }
  if (/^(?:profile|permalink|story)\.php$/u.test(first)) {
    return /^\d+$/u.exec(query.get("id") ?? "")?.[0] ?? null;
  }
  if (["pages", "people", "p"].includes(first)) {
    const id = parts.slice(1).map(numbered).find(Boolean);
    return id ?? asWritten({ parts, query });
  }
  if (first === "pg") {
    return facebook({ parts: parts.slice(1), query });
  }
  if (["groups", "events"].includes(first)) {
    return parts[1] ? `${first}/${low(parts[1])}` : null;
  }
  if (
    ["share", "reel", "photo", "photo.php", "watch", "marketplace"].includes(
      first,
    )
  ) {
    const code = query.get("v") ?? query.get("fbid");
    return parts[1] || code
      ? [...parts, ...(code ? [code] : [])].join("/")
      : null;
  }
  if (
    /\.php$/u.test(first) ||
    ["login", "sharer", "help", "home", "gaming", "hashtag"].includes(first)
  ) {
    return null;
  }
  // Facebook reads a name with or without its dots as the same page.
  return numbered(first) ?? (first.replaceAll(".", "") || null);
}

function instagram(place: Place): Page {
  const [first, second] = [low(place.parts[0]), low(place.parts[1])];
  if (first === "stories" || first === "_u") {
    return second;
  }
  if (["p", "reel", "reels", "tv", "share"].includes(first ?? "")) {
    return second ? asWritten(place) : null;
  }
  return handle("explore", "accounts", "direct", "about", "web")(place);
}

/** TikTok and Threads: a handle starts with @, and people leave it off. */
const atHandle =
  (...notPages: readonly string[]) =>
  (place: Place): Page => {
    const name = handle(...notPages)(place);
    return name ? `@${name.replace(/^@/u, "")}` : null;
  };

function tiktok(place: Place): Page {
  return low(place.parts[0]) === "t"
    ? place.parts[1]
      ? asWritten(place)
      : null
    : atHandle(
        "explore",
        "foryou",
        "login",
        "tag",
        "music",
        "discover",
        "search",
        "live",
      )(place);
}

function youtube(place: Place): Page {
  const first = low(place.parts[0]);
  const id = place.query.get("v") ?? place.query.get("list");
  if (first === "watch" || first === "playlist") {
    return id ? `${first}/${id}` : null;
  }
  if (first === "channel" || first === "shorts" || first === "live") {
    return place.parts[1] ? `${first}/${place.parts[1]}` : null;
  }
  return first === "c" || first === "user" ? low(place.parts[1]) : first;
}

/** An id carried in the address after the ?: a Play Store app, a video. */
const byQuery =
  (name: string) =>
  (place: Place): Page => {
    const id = place.query.get(name);
    return id ? `${place.parts.join("/")}/${id}` : asWritten(place);
  };

/** What names a page on each shared host. */
const PAGES = new Map(
  Object.entries<(place: Place) => Page>({
    "instagram.com": instagram,
    "facebook.com": facebook,
    "tiktok.com": tiktok,
    "youtube.com": youtube,
    "threads.com": atHandle("login", "search"),
    "x.com": handle(
      "i",
      "home",
      "search",
      "explore",
      "hashtag",
      "intent",
      "share",
      "login",
    ),
    "linkedin.com": under("company", "in", "school", "showcase"),
    "pinterest.com": handle("pin", "search", "ideas", "login"),
    "bsky.app": under("profile"),
    "snapchat.com": under("add", "@"),
    "reddit.com": under("r", "u", "user"),
    "twitch.tv": handle("directory", "login"),
    "discord.com": asWritten,
    "discord.gg": asWritten,
    "t.me": handle("s", "joinchat"),
    "wa.me": asWritten,
    "whatsapp.com": asWritten,
    "chat.whatsapp.com": asWritten,
    "m.me": handle(),
    "tumblr.com": handle("explore", "login"),
    "medium.com": asWritten,
    "substack.com": handle("home", "explore"),
    // One link to everything someone has.
    "linktr.ee": handle("login", "register", "discover", "s"),
    "linkin.bio": handle(),
    "beacons.ai": handle(),
    "bio.link": handle(),
    "bio.site": handle(),
    "lnk.bio": handle(),
    "taplink.cc": handle(),
    "allmylinks.com": handle(),
    "campsite.bio": handle(),
    "solo.to": handle(),
    "msha.ke": handle(),
    "stan.store": handle(),
    "hoo.be": handle(),
    "about.me": handle(),
    // Shops, tips, bookings and reviews.
    "etsy.com": under("shop", "listing"),
    "ebay.com": under("str", "usr", "itm"),
    "amazon.com": under("dp", "stores"),
    "amazon.ca": under("dp", "stores"),
    "poshmark.com": under("closet"),
    "depop.com": handle(),
    "redbubble.com": under("people"),
    "gumroad.com": handle("l", "discover"),
    "ko-fi.com": handle("s", "explore"),
    "buymeacoffee.com": handle(),
    "patreon.com": ({ parts, query }) =>
      handle(
        "login",
        "explore",
      )({
        parts: low(parts[0]) === "c" ? parts.slice(1) : parts,
        query,
      }),
    "gofundme.com": under("f"),
    "kickstarter.com": asWritten,
    "indiegogo.com": asWritten,
    "cash.app": handle(),
    "venmo.com": under("u"),
    "paypal.me": handle(),
    "paypal.com": asWritten,
    "buy.stripe.com": asWritten,
    "square.link": asWritten,
    "squareup.com": asWritten,
    "book.squareup.com": asWritten,
    "order.online": asWritten,
    "partiful.com": asWritten,
    "calendly.com": handle(),
    "vagaro.com": handle(),
    "booksy.com": asWritten,
    "yelp.com": under("biz"),
    "tripadvisor.com": asWritten,
    "nextdoor.com": under("pages"),
    "alignable.com": asWritten,
    "toasttab.com": asWritten,
    "doordash.com": under("store"),
    "ubereats.com": asWritten,
    "grubhub.com": asWritten,
    "opentable.com": asWritten,
    "airbnb.com": under("rooms"),
    "eventbrite.com": asWritten,
    "meetup.com": handle("find", "login"),
    "lu.ma": asWritten,
    "luma.com": asWritten,
    // Work, portfolios and code.
    "github.com": handle(),
    "gitlab.com": asWritten,
    "bitbucket.org": asWritten,
    "npmjs.com": asWritten,
    "pypi.org": asWritten,
    "huggingface.co": asWritten,
    "behance.net": handle("gallery", "search"),
    "dribbble.com": handle("shots", "search"),
    "deviantart.com": handle(),
    "artstation.com": handle("artwork"),
    "vimeo.com": asWritten,
    "on.soundcloud.com": asWritten,
    "soundcloud.com": handle("discover", "search"),
    "open.spotify.com": asWritten,
    "music.apple.com": asWritten,
    "podcasts.apple.com": asWritten,
    "apps.apple.com": asWritten,
    "testflight.apple.com": asWritten,
    "crates.io": asWritten,
    "hub.docker.com": asWritten,
    "play.google.com": byQuery("id"),
    "chromewebstore.google.com": asWritten,
    "producthunt.com": under("products", "posts"),
    "devpost.com": asWritten,
    "codepen.io": handle(),
    "replit.com": asWritten,
    "scratch.mit.edu": asWritten,
    "thingiverse.com": asWritten,
    "printables.com": asWritten,
    "instructables.com": asWritten,
    "roblox.com": asWritten,
    "store.steampowered.com": asWritten,
    // Files and pages people share.
    "sites.google.com": under("view"),
    "docs.google.com": asWritten,
    "drive.google.com": asWritten,
    "forms.gle": asWritten,
    "maps.app.goo.gl": asWritten,
    "maps.google.com": byQuery("cid"),
    "goo.gl": asWritten,
    "g.page": asWritten,
    "google.com": asWritten,
    "notion.so": asWritten,
    "dropbox.com": asWritten,
    "figma.com": asWritten,
    "canva.com": asWritten,
    "chatgpt.com": asWritten,
    "claude.ai": asWritten,
    // Short links: each code is a page of its own.
    "bit.ly": asWritten,
    "tinyurl.com": asWritten,
    "fb.me": asWritten,
    "vm.tiktok.com": asWritten,
    "youtu.be": asWritten,
    "pin.it": asWritten,
    "lnkd.in": asWritten,
  }),
);

const DEVICES = ["", "m.", "mobile.", "web."];
/** The names of theirs people paste links from most. */
const ELSEWHERE = new Map(
  Object.entries({
    "facebook.com": [
      ...["business", "touch", "mbasic", "web", "l", "en-gb", "es-la", "es-es"],
      ...["fr-fr", "fr-ca", "de-de", "it-it", "pt-br", "pl-pl", "ar-ar"],
    ].map((name) => `${name}.facebook.com`),
    "linkedin.com": ["ca", "uk", "au", "in", "fr", "de", "nl", "ie", "br"].map(
      (name) => `${name}.linkedin.com`,
    ),
    "pinterest.com": [
      ...["ca", "uk", "au", "in", "fr", "de", "es", "it", "br", "mx"].map(
        (name) => `${name}.pinterest.com`,
      ),
      ...["ca", "co.uk", "com.au", "fr", "de", "es", "it", "com.mx"].map(
        (ending) => `pinterest.${ending}`,
      ),
    ],
  }),
);

/**
 * Every name a shared host's pages were claimed under when a whole host was
 * one address: a claim on twitter.com still stands for its page on x.com.
 */
export function namesOfHost(host: string): readonly string[] {
  const names = [
    host,
    ...[...SAME_HOST].flatMap(([name, same]) => (same === host ? [name] : [])),
  ];
  return [
    ...names.flatMap((name) => DEVICES.map((device) => `${device}${name}`)),
    ...(ELSEWHERE.get(host) ?? []),
  ];
}

/** Google Docs, Sheets and Drive end a file's address with how it was opened. */
const HOW_OPENED = new Set(["edit", "view", "preview", "viewform", "copy"]);

function sharedHostOf(hostname: string): string | null {
  const named = hostname
    .toLowerCase()
    .replace(/\.$/u, "")
    .replace(/^www\./u, "");
  // m.me is a host of its own, not me's phone pages.
  if (PAGES.has(named)) {
    return named;
  }
  const bare = named
    .replace(/^(?:m|mobile|web)\./u, "")
    // Pinterest answers at each country's own ending.
    .replace(
      /^(?:[a-z]{2}\.)?pinterest\.[a-z]{2,3}(?:\.[a-z]{2})?$/u,
      "pinterest.com",
    );
  const host = SAME_HOST.get(bare) ?? bare;
  if (PAGES.has(host)) {
    return host;
  }
  return ANY_SUBDOMAIN.find((service) => host.endsWith(`.${service}`)) ?? null;
}

/**
 * The page an address names on a host many people share: `page` null when it
 * names only the host, or a part of it that is nobody's (a sign-in page).
 * Null for a site on a host of its own, where the host is the address.
 */
export function sharedPage(
  url: URL,
): { readonly host: string; readonly page: string | null } | null {
  const host = sharedHostOf(url.hostname);
  if (!host) {
    return null;
  }
  const parts = url.pathname.split("/").filter(Boolean).map(decoded);
  if (host.endsWith(".google.com") && HOW_OPENED.has(parts.at(-1) ?? "")) {
    parts.pop();
  }
  const read = PAGES.get(host);
  return { host, page: read?.({ parts, query: url.searchParams }) ?? null };
}

function decoded(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}
