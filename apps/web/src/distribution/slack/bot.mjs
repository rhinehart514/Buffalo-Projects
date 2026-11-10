import process from "node:process";
import console from "node:console";
import { unlinkSync, realpathSync } from "node:fs";
import { readFile, open, writeFile, mkdir, unlink } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { searchEvents } from "../../events/searchRequests.mjs";
import { resolveEventRequest } from "../../events/searchReference.mjs";
import { understandEventRequest } from "../../events/searchUnderstanding.mjs";
import { SourceCache } from "../../events/searchCache.mjs";
import { searchJobs, widerJobSearch } from "../../jobs/searchRequests.mjs";
import { readApproved } from "../../events/wnyPulse/read.mjs";
import { searchResources } from "../../opportunityActions/searchRequests.mjs";
import {
  presentEvents,
  presentHome,
  presentJobs,
  presentResources,
} from "./presentation.mjs";
import { PrivateSlack } from "./slack.mjs";
import { RequestRuntime } from "./runtime.mjs";
import { FeedbackJournal } from "./feedback.mjs";
import {
  DEFAULT_ACCESS,
  PILOT_APP,
  PILOT_CHANNEL,
  PILOT_TEAM,
  admitsChannel,
  admitsConversation,
  admitsUser,
  loadAccess,
} from "./access.mjs";
import { join } from "node:path";
const { fetch, AbortSignal, WebSocket, setTimeout, clearTimeout, setInterval } =
  globalThis;
const CHANNEL = PILOT_CHANNEL;

/**
 * Which handler an Events API payload is admitted to, or null. Workspace and
 * app always match; people and conversations follow the access configuration,
 * whose defaults are the private pilot.
 */
export function admission(payload, access = DEFAULT_ACCESS) {
  const event = payload?.event;
  if (
    payload?.team_id !== PILOT_TEAM ||
    payload.api_app_id !== PILOT_APP ||
    typeof payload.event_id !== "string" ||
    !event ||
    event.bot_id
  )
    return null;
  switch (event.type) {
    case "app_mention":
      return admitsChannel(access, event.channel) &&
        admitsUser(access, event.user) &&
        !event.subtype &&
        typeof event.ts === "string"
        ? "request"
        : null;
    case "message":
      return access.directMessages &&
        event.channel_type === "im" &&
        /^D[A-Z0-9]+$/.test(String(event.channel)) &&
        admitsUser(access, event.user) &&
        !event.subtype &&
        typeof event.text === "string" &&
        typeof event.ts === "string"
        ? "request"
        : null;
    case "app_home_opened":
      return access.home && event.tab === "home" && admitsUser(access, event.user)
        ? "home"
        : null;
    case "team_join":
      return access.welcome &&
        /^[UW][A-Z0-9]{6,}$/.test(String(event.user?.id)) &&
        !event.user.is_bot &&
        !event.user.deleted &&
        event.user.team_id === PILOT_TEAM
        ? "welcome"
        : null;
    case "link_shared":
      return access.unfurl &&
        admitsConversation(access, event.channel) &&
        admitsUser(access, event.user) &&
        typeof event.message_ts === "string" &&
        Array.isArray(event.links)
        ? "unfurl"
        : null;
    default:
      return null;
  }
}

export const permitted = (payload, access = DEFAULT_ACCESS) =>
  admission(payload, access) === "request";

export async function receive(payload, runtime, access = DEFAULT_ACCESS) {
  switch (admission(payload, access)) {
    case "request":
      return runtime.accept(payload);
    case "home":
      return runtime.home(payload.event.user);
    case "welcome":
      return runtime.welcome(payload);
    case "unfurl":
      return runtime.unfurl(payload);
    default:
      return false;
  }
}

/** `/buffalo <question>`: the same admission, any conversation (replies are private by default). */
export function commandPermitted(command, access = DEFAULT_ACCESS) {
  return Boolean(
    access.slashCommand &&
      command?.team_id === PILOT_TEAM &&
      command.api_app_id === PILOT_APP &&
      command.command === "/buffalo" &&
      admitsUser(access, command.user_id) &&
      typeof command.trigger_id === "string" &&
      typeof command.text === "string" &&
      /^https:\/\/hooks\.slack\.com\//.test(String(command.response_url)) &&
      (access.slashVisibility === "ephemeral" ||
        admitsConversation(access, command.channel_id)),
  );
}

/** Button clicks and modal submissions from admitted people in admitted places. */
export function interactionPermitted(payload, access = DEFAULT_ACCESS) {
  if (
    payload?.team?.id !== PILOT_TEAM ||
    payload.api_app_id !== PILOT_APP ||
    !admitsUser(access, payload.user?.id)
  )
    return false;
  if (payload.type === "view_submission") return true;
  if (payload.type !== "block_actions") return false;
  const container = payload.container || {};
  return container.is_ephemeral
    ? /^https:\/\/hooks\.slack\.com\//.test(String(payload.response_url))
    : admitsConversation(access, container.channel_id);
}

/** One Socket Mode envelope to its admitted handler. Unadmitted input is ignored. */
export async function dispatch(envelope, runtime, access = DEFAULT_ACCESS) {
  if (envelope?.type === "events_api")
    return receive(envelope.payload, runtime, access);
  if (envelope?.type === "slash_commands")
    return commandPermitted(envelope.payload, access)
      ? runtime.acceptCommand(envelope.payload)
      : false;
  if (envelope?.type === "interactive")
    return interactionPermitted(envelope.payload, access)
      ? runtime.act(envelope.payload)
      : false;
  return false;
}

async function start() {
  if (
    !process.env.BP_SLACK_BOT_TOKEN_FILE ||
    !process.env.BP_SLACK_APP_TOKEN_FILE ||
    !process.env.BP_SLACK_STATE_DIR
  )
    throw new Error("Missing private token file or local state directory");
  const bot = (
    await readFile(process.env.BP_SLACK_BOT_TOKEN_FILE, "utf8")
  ).trim();
  const app = (
    await readFile(process.env.BP_SLACK_APP_TOKEN_FILE, "utf8")
  ).trim();
  const directory = process.env.BP_SLACK_STATE_DIR;
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const lockPath = join(directory, "listener.lock");
  try {
    const pid = Number(await readFile(lockPath, "utf8"));
    if (!Number.isInteger(pid) || pid <= 0) throw new Error("Invalid lock");
    let live = true;
    try {
      process.kill(pid, 0);
    } catch (error) {
      if (error.code === "ESRCH") live = false;
      else throw error;
    }
    if (live) throw new Error("Listener already active");
    await unlink(lockPath);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const lock = await open(lockPath, "wx", 0o600);
  await lock.writeFile(String(process.pid));
  await lock.close();
  process.once("exit", () => {
    try {
      unlinkSync(lockPath);
    } catch {
      /* Own lock only. */
    }
  });
  process.once("SIGINT", () => process.exit(0));
  process.once("SIGTERM", () => process.exit(0));
  let { access, error: accessError } = await loadAccess(
    process.env.BP_SLACK_ACCESS_CONFIG_FILE,
  );
  if (accessError)
    console.error("Access configuration invalid; using the private pilot only.");
  // A config edit takes effect within a minute; an invalid file means pilot only.
  setInterval(async () => {
    const next = await loadAccess(process.env.BP_SLACK_ACCESS_CONFIG_FILE);
    if (next.error && !accessError)
      console.error("Access configuration invalid; using the private pilot only.");
    accessError = next.error;
    access = next.access;
  }, 60000).unref();
  const currentAccess = () => access;
  const slack = new PrivateSlack(bot, fetch, currentAccess);
  await slack.scope();
  const feedback = await new FeedbackJournal(directory).init();
  const runtime = new RequestRuntime(directory, slack, {
    access: currentAccess,
    feedback,
  });
  await runtime.init();
  const cache = new SourceCache(process.env.BP_SLACK_CACHE_DIR);
  runtime.jobs = async (criteria) => {
    const result = await searchJobs(criteria, { cache });
    // A dead end offers the nearest search that has openings.
    if (!result.matches.length && !result.unavailable)
      result.wider = await widerJobSearch(criteria).catch(() => null);
    return presentJobs(result);
  };
  runtime.resources = async (criteria) =>
    presentResources(await searchResources(criteria, { cache }));
  runtime.homeView = async (now) => {
    const [events, jobs] = await Promise.allSettled([
      searchEvents("events this week", now, undefined, { cache }),
      searchJobs({ limit: 5 }, { cache }),
    ]);
    return presentHome({
      events:
        events.status === "fulfilled" && events.value.matches
          ? events.value
          : null,
      jobs: jobs.status === "fulfilled" ? jobs.value : null,
    });
  };
  runtime.resolve = (text, now, previous, options = {}) =>
    resolveEventRequest(text, now, previous, { cache, ...options });
  runtime.reply = async (criteria, now) =>
    presentEvents(await searchEvents(criteria, now, undefined, { cache }));
  let judgmentMode = "local";
  if (process.env.BP_SLACK_JEV_CONFIG_FILE) {
    try {
      const { createEventJudgment } = await import("./judgment.ts");
      const jev = await createEventJudgment(
        process.env.BP_SLACK_JEV_CONFIG_FILE,
        directory,
      );
      if (jev) {
        const { judge, interpret } = jev;
        judgmentMode = interpret ? "jev-request" : "jev-configured";
        runtime.reply = async (criteria, now, request) =>
          presentEvents(
            await searchEvents(criteria, now, undefined, {
              cache,
              judge,
              request,
            }),
          );
        if (interpret) {
          // Jev reads the addressed message; local parsing is only the fallback.
          runtime.deferred = true;
          runtime.keepRequestText = true;
          runtime.resolve = async (text, now, previous, options = {}) => {
            try {
              const understood = await understandEventRequest(text, now, previous, {
                interpret,
                cache,
                followUp: options.followUp,
              });
              if (!understood.fallback) return understood;
              return resolveEventRequest(text, now, previous, { cache, ...options });
            } catch {
              return resolveEventRequest(text, now, previous, { cache, ...options });
            }
          };
        }
      }
    } catch {
      console.error(
        "Semantic matching configuration unavailable; using local event search.",
      );
    }
  }
  // A model reads each search question first when its settings file turns it on.
  let reader = "local";
  if (process.env.BP_SLACK_MODEL_CONFIG_FILE) {
    try {
      const { createUnderstanding } = await import("./understanding.mjs");
      const understanding = await createUnderstanding(
        process.env.BP_SLACK_MODEL_CONFIG_FILE,
        directory,
        { pulseRows: async () => (await cache.get("pulse-v2", readApproved)).rows },
      );
      if (understanding) {
        runtime.understand = understanding.understand;
        reader = understanding.model;
      }
    } catch {
      console.error("Model reader configuration unavailable; using local parsing.");
    }
  }
  const warm = () => {
    searchEvents("events this week", new Date(), undefined, { cache }).catch(
      () => {},
    );
    if (access.home) searchJobs({ limit: 5 }, { cache }).catch(() => {});
  };
  warm();
  setInterval(warm, 300000).unref();
  const health = async (status) =>
    writeFile(
      join(directory, "health.json"),
      JSON.stringify({
        status,
        pid: process.pid,
        at: new Date().toISOString(),
        channel: CHANNEL,
        pending: runtime.pending,
        judgment: judgmentMode,
        reader,
        access: {
          channels: access.channels.length,
          directMessages: access.directMessages,
          slashCommand: access.slashCommand,
          allMembers: access.allMembers,
          welcome: access.welcome,
          home: access.home,
          unfurl: access.unfurl,
          feedback: access.feedback,
          valid: !accessError,
        },
      }),
      { mode: 0o600 },
    );
  for (;;) {
    try {
      await health("connecting");
      const response = await fetch(
        "https://slack.com/api/apps.connections.open",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${app}` },
          signal: AbortSignal.timeout(12000),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.ok)
        throw new Error("Socket authentication failed");
      await new Promise((resolve, reject) => {
        const socket = new WebSocket(result.url);
        // Periodic rotation also repairs silently dead connections after sleep/network changes.
        const rotation = setTimeout(() => socket.close(), 300000);
        socket.addEventListener("open", () => {
          health("connected").catch(() => socket.close());
          console.log("Private event listener connected.");
        });
        socket.addEventListener("close", () => {
          clearTimeout(rotation);
          resolve();
        });
        socket.addEventListener("error", () => {
          clearTimeout(rotation);
          socket.close();
          reject(new Error("Socket failed"));
        });
        let admission = Promise.resolve();
        socket.addEventListener("message", (message) => {
          let envelope;
          try {
            envelope = JSON.parse(String(message.data));
          } catch {
            return;
          }
          if (envelope.type === "disconnect") {
            socket.close();
            return;
          }
          admission = admission
            .then(async () => {
              await dispatch(envelope, runtime, access);
              if (envelope.envelope_id && socket.readyState === WebSocket.OPEN)
                socket.send(
                  JSON.stringify({ envelope_id: envelope.envelope_id }),
                );
              await health("connected");
            })
            .catch(() => {
              socket.close();
            });
        });
      });
    } catch {
      console.error("Private event socket unavailable; retrying.");
    }
    await health("reconnecting");
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
}

if (
  process.argv[1] &&
  process.argv[1] !== "-" &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
)
  start().catch(() => {
    console.error(
      "Event bot could not start. Check credentials and local state lock.",
    );
    process.exitCode = 1;
  });
