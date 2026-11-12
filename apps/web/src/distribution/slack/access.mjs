import { z } from "zod";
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

const flag = (key) =>
  z.boolean({ error: `${key} must be true or false` }).optional();
const AccessFile = z
  .object({
    channels: z
      .array(
        z.string().regex(/^[CG][A-Z0-9]{6,}$/, {
          error: "channels must be a list of Slack channel IDs",
        }),
        { error: "channels must be a list of Slack channel IDs" },
      )
      .max(50, { error: "channels must be a list of Slack channel IDs" })
      .optional(),
    slashVisibility: z
      .enum(["ephemeral", "in_channel"], {
        error: "slashVisibility must be ephemeral or in_channel",
      })
      .optional(),
    ...Object.fromEntries(BOOLEAN_KEYS.map((key) => [key, flag(key)])),
  })
  .strict();

/** Strict parse: unknown keys or wrong types reject the whole file. */
export function parseAccess(value) {
  const parsed = AccessFile.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(
      issue?.code === "unrecognized_keys"
        ? `Unknown access setting: ${issue.keys.join(", ")}`
        : issue?.message || "Access configuration must be an object",
    );
  }
  const result = { ...DEFAULT_ACCESS, ...parsed.data };
  result.channels = Object.freeze([...new Set(parsed.data.channels ?? [])]);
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

export const isUserId = (user) => /^[UW][A-Z0-9]{6,}$/.test(String(user ?? ""));

export const admitsUser = (access, user) =>
  access.allMembers ? isUserId(user) : PILOT_PEOPLE.includes(user);

/** Channels (not DMs) where an addressed message may be answered. */
export const admitsChannel = (access, channel) =>
  channel === PILOT_CHANNEL || access.channels.includes(channel);

/** Any conversation the bot may write into: admitted channels, or DMs when on. */
export const admitsConversation = (access, channel) =>
  admitsChannel(access, channel) ||
  (access.directMessages && /^D[A-Z0-9]+$/.test(String(channel ?? "")));
