import { readFile } from "node:fs/promises";

/** Workspace, app and the two people admitted by the private pilot. */
export const PILOT_TEAM = "TL8MSA6FM";
export const PILOT_CHANNEL = "C0CG7D4HQEM";
export const PILOT_APP = "A0CG51BBASE";
export const PILOT_PEOPLE = Object.freeze(["U08C009FWK1", "ULTREDPJ8"]);

/**
 * Who and where the bot answers. Every switch that widens admission defaults
 * off, so a missing or broken file leaves exactly the private pilot.
 */
export const DEFAULT_ACCESS = Object.freeze({
  /** Extra channel IDs where @mentions are answered, beyond the pilot channel. */
  channels: Object.freeze([]),
  /** Answer direct messages to the bot. */
  directMessages: false,
  /** Answer `/buffalo <question>`. */
  slashCommand: false,
  /** "ephemeral" (only the asker sees it) or "in_channel". */
  slashVisibility: "ephemeral",
  /** Admit every workspace member instead of only the pilot people. */
  allMembers: false,
  /** DM new workspace members once (`team_join`). */
  welcome: false,
  /** Publish the App Home tab. */
  home: false,
  /** Unfurl buffaloprojects.com job, event and project links. */
  unfurl: false,
  /** Helpful / Not helpful buttons under every answer. */
  feedback: true,
});

const BOOLEAN_KEYS = [
  "directMessages",
  "slashCommand",
  "allMembers",
  "welcome",
  "home",
  "unfurl",
  "feedback",
];

/** Strict parse: unknown keys or wrong types reject the whole file. */
export function parseAccess(value) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Access configuration must be an object");
  const result = { ...DEFAULT_ACCESS };
  for (const [key, entry] of Object.entries(value)) {
    if (key === "channels") {
      if (
        !Array.isArray(entry) ||
        entry.length > 50 ||
        entry.some((id) => typeof id !== "string" || !/^[CG][A-Z0-9]{6,}$/.test(id))
      )
        throw new Error("channels must be a list of Slack channel IDs");
      result.channels = Object.freeze([...new Set(entry)]);
    } else if (key === "slashVisibility") {
      if (entry !== "ephemeral" && entry !== "in_channel")
        throw new Error("slashVisibility must be ephemeral or in_channel");
      result.slashVisibility = entry;
    } else if (BOOLEAN_KEYS.includes(key)) {
      if (typeof entry !== "boolean") throw new Error(`${key} must be true or false`);
      result[key] = entry;
    } else throw new Error(`Unknown access setting: ${key}`);
  }
  return Object.freeze(result);
}

/** A missing file is the pilot default; an invalid one fails closed to it too. */
export async function loadAccess(path) {
  if (!path) return { access: DEFAULT_ACCESS, error: null };
  try {
    return {
      access: parseAccess(JSON.parse(await readFile(path, "utf8"))),
      error: null,
    };
  } catch (error) {
    if (error.code === "ENOENT") return { access: DEFAULT_ACCESS, error: null };
    return { access: DEFAULT_ACCESS, error: error.message };
  }
}

export const isUserId = (user) =>
  typeof user === "string" && /^[UW][A-Z0-9]{6,}$/.test(user);

export const admitsUser = (access, user) =>
  access.allMembers ? isUserId(user) : PILOT_PEOPLE.includes(user);

/** Channels (not DMs) where an addressed message may be answered. */
export const admitsChannel = (access, channel) =>
  channel === PILOT_CHANNEL || access.channels.includes(channel);

/** Any conversation the bot may write into: admitted channels, or DMs when on. */
export const admitsConversation = (access, channel) =>
  admitsChannel(access, channel) ||
  (access.directMessages && typeof channel === "string" && /^D[A-Z0-9]+$/.test(channel));
