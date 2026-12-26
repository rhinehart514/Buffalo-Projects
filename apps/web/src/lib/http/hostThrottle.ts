/**
 * Per-host request limits shared by every source running in one process.
 *
 * Several employers can sit behind one rate limit. Every Workday tenant
 * (mtb.wd5.myworkdayjobs.com, ih.wd1.myworkdayjobs.com, ...) is served
 * through one Cloudflare edge: in the 2026-11-16 and 11-17 refreshes,
 * tenants on wd1, wd5, wd12, wd115 and wd50x all answered HTTP 429 in the
 * same run, robots.txt included. So limits are keyed by throttle group, not
 * by source, the group is the whole myworkdayjobs.com family, and a 429
 * pauses the whole group.
 */

export interface HostLimit {
  /** Requests in flight at once. */
  concurrency: number;
  /** Minimum gap between request starts. */
  minIntervalMs: number;
}

export const WORKDAY_GROUP = "myworkdayjobs.com";
/** Every PrismHR Hiring board is one platform, read a page per posting. */
export const PRISMHR_HIRE_GROUP = "prismhr-hire.com";
/** So is every CareerPlug board. */
export const CAREERPLUG_GROUP = "careerplug.com";
/** Hireology serves every employer's board from one host. */
const HIREOLOGY_GROUP = "careers.hireology.com";

/** A platform's tenants share one limit: Workday's (any data center), PrismHR's, CareerPlug's. */
export function throttleGroup(hostname: string): string {
  const host = hostname.toLowerCase();
  return (
    [WORKDAY_GROUP, PRISMHR_HIRE_GROUP, CAREERPLUG_GROUP].find(
      (group) => host === group || host.endsWith(`.${group}`),
    ) ?? host
  );
}

/**
 * Measured on wd5 with four tenants read together: at 3 concurrent/200ms the
 * first 429 came 58s in, after 269 requests in the preceding minute; at 2
 * concurrent/250ms the peak was 198 a minute and nothing was throttled. The
 * limit now covers every data center at once, so the interval is stretched
 * to cap the whole family at 150 requests a minute.
 */
export const WORKDAY_LIMIT: HostLimit = { concurrency: 2, minIntervalMs: 400 };
/**
 * One request at a time to any other host. Sources share hosts (Paylocity,
 * Greenhouse, Ashby), so this, not the number of sources read at once, is what
 * a host feels.
 */
export const DEFAULT_LIMIT: HostLimit = { concurrency: 1, minIntervalMs: 0 };

/**
 * ADP Workforce Now serves every employer's public board from one host; its
 * reads are one listing page and one detail per requisition, kept to about
 * two a second for all tenants together.
 */
export const ADP_LIMIT: HostLimit = { concurrency: 1, minIntervalMs: 500 };

/**
 * Employer career sites read page by page (a Phenom search page, then one
 * page per posting) instead of from a feed: one request a second each.
 * Every host a Phenom, Eightfold or TalentBrew source reads is listed, and a test fails
 * when a registered one is missing.
 */
export const CAREER_SITE_LIMIT: HostLimit = {
  concurrency: 1,
  minIntervalMs: 1_000,
};
export const CAREER_SITE_HOSTS: ReadonlySet<string> = new Set([
  "audacyinc.dejobs.org",
  "dejobs.org",
  "careers.maurices.com",
  "careers.baskinrobbins.com",
  "careers.rallyhouse.com",
  "careers.asurion.com",
  "careers.becomearoadie.com",
  "jobs.alz.org",
  "careers.clearchoice.com",
  "citi.eightfold.ai",
  "careers.dupont.com",
  "careers.pilotcompany.com",
  "jobs.ryder.com",
  "microsites.dejobs.org",
  "mtb.dejobs.org",
  "winlandfoods.dejobs.org",
  "xyleminc.dejobs.org",
  "careers.dollartree.com",
  "careers.excellusbcbs.com",
  "careers.extraspace.com",
  "careers.familydollar.com",
  "careers.highmarkhealth.org",
  "careers.oreillyauto.com",
  "careers.panerabread.com",
  "careers.petco.com",
  "careers.rochesterregional.org",
  "careers.starktech.com",
  "careers.usfoods.com",
  "corporate.target.com",
  "jobs.advanceautoparts.com",
  "jobs.cvshealth.com",
  "jobs.nfta.com",
  "jobs.northropgrumman.com",
  "jobs.thermofisher.com",
  "jobs.wegmans.com",
  "pod9.app.loxo.co",
  "talent.lowes.com",
  "www.att.jobs",
  "www3.erie.gov",
  "arcadis.eightfold.ai",
  "careers.conduent.com",
  "careers.octapharmaplasma.com",
  "careers.skechers.com",
  "jobs.applied.com",
  "jobs.baxter.com",
  "raccareers.com",
  "www.trugreenjobs.com",
  "careers.basspro.com",
  "careers.carmax.com",
  "careers.compass-usa.com",
  "careers.dunkindonuts.com",
  "careers.essilorluxottica.com",
  "careers.fedex.com",
  "careers.flooranddecor.com",
  "careers.hubbell.com",
  "careers.jimmyjohns.com",
  "careers.mckesson.com",
  "careers.molinahealthcare.com",
  "careers.nike.com",
  "careers.questdiagnostics.com",
  "careers.roberthalf.com",
  "careers.shakeshack.com",
  "careers.sunbeltrentals.com",
  "careers.terracon.com",
  "jobs.genpt.com",
  "jobs.grainger.com",
  "jobs.loves.com",
  "jobs.onemainfinancial.com",
  "jobs.pfchangs.com",
  "jobs.us.sodexo.com",
  "www.jobs-ups.com",
  "apply.starbucks.com",
  "careers.7-eleven.com",
  "careers.aldi.us",
  "careers.arbys.com",
  "careers.aspendental.com",
  "careers.bathandbodyworks.com",
  "careers.cintas.com",
  "careers.dennys.com",
  "careers.fivebelow.com",
  "careers.michaels.com",
  "careers.runnings.com",
  "careers.safelite.com",
  "careers.t-mobile.com",
  "careers.teksystems.com",
  "careers.wellnow.com",
  "careers.wholefoods.com",
  "jobs.aus.com",
  "jobs.chipotle.com",
  "jobs.citizensbank.com",
  "jobs.spectrum.com",
  "jobs.tjx.com",
  "jobs.vioc.com",
  "jobs.walgreens.com",
  "jobs.xpo.com",
  "www.careers.ford.com",
  "www.tractorsupply.careers",
]);

/**
 * Career sites whose robots.txt sets a Crawl-delay, in milliseconds. The
 * robots guard does not read Crawl-delay, so the delay is kept here.
 */
export const CRAWL_DELAY_HOSTS: ReadonlyMap<string, number> = new Map([
  ["www.dickssportinggoods.jobs", 10_000],
  ["careers.discounttire.com", 10_000],
  ["jobs.kfc.com", 10_000],
  ["jobs.pizzahut.com", 10_000],
  ["jobs.tacobell.com", 10_000],
]);

/** Every ApplicantStack tenant's robots.txt asks for `Crawl-delay: 5`. */
export const APPLICANTSTACK_LIMIT: HostLimit = {
  concurrency: 1,
  minIntervalMs: 5_000,
};

export function hostLimit(group: string): HostLimit {
  if (group === WORKDAY_GROUP) {
    return WORKDAY_LIMIT;
  }
  const crawlDelay = CRAWL_DELAY_HOSTS.get(group);
  if (crawlDelay !== undefined) {
    return { concurrency: 1, minIntervalMs: crawlDelay };
  }
  if (group.endsWith(".applicantstack.com")) {
    return APPLICANTSTACK_LIMIT;
  }
  if (group === PRISMHR_HIRE_GROUP || CAREER_SITE_HOSTS.has(group)) {
    return CAREER_SITE_LIMIT;
  }
  return ["workforcenow.adp.com", CAREERPLUG_GROUP, HIREOLOGY_GROUP].includes(
    group,
  )
    ? ADP_LIMIT
    : DEFAULT_LIMIT;
}

/** First back-off after a 429 without Retry-After; doubles per repeat. */
export const RATE_LIMIT_BACKOFF_MS = 5_000;
/** A longer Retry-After fails the request instead of stalling the run. */
export const MAX_RATE_LIMIT_WAIT_MS = 30_000;
/** Back-offs one request, or one robots.txt read, takes before failing. */
export const MAX_RATE_LIMIT_WAITS = 3;
/**
 * Total 429 back-off one source may take across all of its requests. Past
 * it the source fails, keeping its previous postings, instead of holding the
 * run; the refresh tries it once more at the end of its lane.
 */
export const MAX_SOURCE_RATE_LIMIT_WAIT_MS = 180_000;

/**
 * How long a bot challenge closes a host. Since 2026-11-16 the refreshes
 * have met HTTP 429 from nearly every myworkdayjobs.com tenant, and on 11-18
 * those answers carried `cf-mitigated: challenge`: Cloudflare asking for a
 * browser, not a slower client. Waiting seconds and asking again only adds
 * challenged requests (the 11/18 refreshes sent hundreds and spent most of
 * 90 minutes backing off), so the host stays closed for the rest of the run.
 *
 * Only that host: challenges come tenant by tenant. On 2026-12-10, from one
 * address within minutes, xylem and roswellpark challenged while mtb, moog,
 * ih, geico and nbtbancorp answered 200, and which ones challenged changed
 * from minute to minute. Closing the whole Workday family on the first
 * challenge left about 25 employers never read (issue 337). A wall on every
 * tenant costs one challenged request per tenant, about 30 a run.
 */
export const CHALLENGE_HOLD_MS = 60 * 60 * 1000;

/** True when the response is a Cloudflare bot challenge, whatever its status. */
export function isBotChallenge(
  headers: { get(name: string): string | null } | null | undefined,
): boolean {
  return headers?.get("cf-mitigated")?.trim().toLowerCase() === "challenge";
}

/**
 * The wait before retry `attempt` (0-based) after a 429, or null to give up:
 * Retry-After when the server sent one, else a doubling back-off; never more
 * than MAX_RATE_LIMIT_WAITS retries or MAX_RATE_LIMIT_WAIT_MS at once.
 */
export function rateLimitWait(
  attempt: number,
  retryAfter: number | null,
): number | null {
  const wait = retryAfter ?? RATE_LIMIT_BACKOFF_MS * 2 ** attempt;
  return attempt >= MAX_RATE_LIMIT_WAITS || wait > MAX_RATE_LIMIT_WAIT_MS
    ? null
    : wait;
}

interface GroupState {
  active: number;
  nextStartAt: number;
  pausedUntil: number;
  /** Until when a bot challenge keeps each challenged host unsent. */
  challengedHosts: Map<string, number>;
  /** Serializes starts so waiting requests go in arrival order. */
  starts: Promise<void>;
  onRelease: (() => void) | null;
}

export interface HostThrottleClock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

const realClock: HostThrottleClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export class HostThrottle {
  readonly #groups = new Map<string, GroupState>();
  readonly #limitFor: (group: string) => HostLimit;
  readonly #clock: HostThrottleClock;

  constructor(
    limitFor: (group: string) => HostLimit = hostLimit,
    clock: HostThrottleClock = realClock,
  ) {
    this.#limitFor = limitFor;
    this.#clock = clock;
  }

  #state(group: string): GroupState {
    let state = this.#groups.get(group);
    if (!state) {
      state = {
        active: 0,
        nextStartAt: 0,
        pausedUntil: 0,
        challengedHosts: new Map(),
        starts: Promise.resolve(),
        onRelease: null,
      };
      this.#groups.set(group, state);
    }
    return state;
  }

  /** Runs `task` once the host's group has a free slot and its gap passed. */
  async run<T>(hostname: string, task: () => Promise<T>): Promise<T> {
    const group = throttleGroup(hostname);
    const state = this.#state(group);
    const limit = this.#limitFor(group);
    const turn = state.starts.then(async () => {
      for (;;) {
        if (state.active >= limit.concurrency) {
          await new Promise<void>((resolve) => {
            state.onRelease = resolve;
          });
          continue;
        }
        const wait =
          Math.max(state.nextStartAt, state.pausedUntil) - this.#clock.now();
        if (wait > 0) {
          await this.#clock.sleep(wait);
          continue;
        }
        break;
      }
      state.active += 1;
      state.nextStartAt = this.#clock.now() + limit.minIntervalMs;
    });
    state.starts = turn;
    await turn;
    try {
      return await task();
    } finally {
      state.active -= 1;
      const release = state.onRelease;
      state.onRelease = null;
      release?.();
    }
  }

  /** Closes the host, not its group, after a bot challenge (CHALLENGE_HOLD_MS). */
  challenge(hostname: string): void {
    const host = hostname.toLowerCase();
    const hosts = this.#state(throttleGroup(host)).challengedHosts;
    hosts.set(
      host,
      Math.max(hosts.get(host) ?? 0, this.#clock.now() + CHALLENGE_HOLD_MS),
    );
  }

  /** True while a bot challenge keeps the host closed. */
  challenged(hostname: string): boolean {
    const host = hostname.toLowerCase();
    return (
      (this.#groups.get(throttleGroup(host))?.challengedHosts.get(host) ?? 0) >
      this.#clock.now()
    );
  }

  /** Holds every request to the host's group for `ms` (a 429 back-off). */
  pause(hostname: string, ms: number): void {
    const state = this.#state(throttleGroup(hostname));
    state.pausedUntil = Math.max(state.pausedUntil, this.#clock.now() + ms);
  }
}

/** Parses Retry-After (delta seconds or an HTTP date) into milliseconds. */
export function retryAfterMs(
  value: string | null | undefined,
  now: number,
): number | null {
  const text = value?.trim();
  if (!text) {
    return null;
  }
  if (/^\d+$/.test(text)) {
    return Number(text) * 1000;
  }
  const date = Date.parse(text);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}
