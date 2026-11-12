import { URL, URLSearchParams } from "node:url";
import {
  DEFAULT_ACCESS,
  PILOT_CHANNEL,
  PILOT_PEOPLE,
  PILOT_TEAM,
  admitsChannel,
  admitsConversation,
  admitsUser,
} from "./access.mjs";
const { fetch, AbortSignal, setTimeout } = globalThis;
export { PILOT_CHANNEL, PILOT_TEAM };

const WRITES = new Set([
  "chat.postMessage",
  "chat.update",
  "chat.unfurl",
  "views.open",
  "views.publish",
  "conversations.open",
]);

/**
 * The only Slack writer. Every write re-checks the workspace, the bot identity
 * and that the destination is an admitted conversation under the current
 * access configuration. The pilot channel keeps its exact-membership check.
 */
export class PrivateSlack {
  constructor(token, fetcher = fetch, access = () => DEFAULT_ACCESS) {
    this.token = token;
    this.fetcher = fetcher;
    this.access = access instanceof Function ? access : () => access;
  }
  async api(method, body = {}, attempt = 0) {
    const url = new URL(`https://slack.com/api/${method}`),
      read = !WRITES.has(method);
    // Absent optional arguments are left out of the query string, not sent as “undefined”.
    if (read)
      url.search = new URLSearchParams(
        Object.entries(body).filter(([, value]) => value !== undefined),
      );
    const response = await this.fetcher(url.toString(), {
      method: read ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: read ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    // A 429 explicitly rejects the operation; retrying it cannot duplicate an accepted post.
    if (response.status === 429 && attempt < 2) {
      const seconds = Number(response.headers.get("retry-after") || 1);
      if (seconds > 0 && seconds <= 5) {
        await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
        return this.api(method, body, attempt + 1);
      }
    }
    if (!response.ok) throw new Error(`Slack HTTP ${response.status}`);
    const result = await response.json();
    if (!result.ok) {
      const error = new Error(`Slack ${method}: ${result.error}`);
      error.slack = result.error;
      if (result.needed) error.needed = result.needed;
      throw error;
    }
    if (method === "auth.test") {
      const scopes = response.headers?.get?.("x-oauth-scopes");
      if (scopes)
        result.scopes = scopes.split(",").map((scope) => scope.trim());
    }
    return result;
  }
  async identity() {
    const auth = await this.api("auth.test");
    if (auth.team_id !== PILOT_TEAM || !auth.bot_id)
      throw new Error("Expected pilot bot in the test workspace");
    return auth;
  }
  async pilot(auth) {
    const { channel } = await this.api("conversations.info", {
      channel: PILOT_CHANNEL,
    });
    if (!channel.is_private || channel.is_archived || !channel.is_member)
      throw new Error("Expected active private test channel");
    const members = await this.api("conversations.members", {
      channel: PILOT_CHANNEL,
      limit: 200,
    });
    const expected = new Set([...PILOT_PEOPLE, auth.user_id]);
    if (
      members.response_metadata?.next_cursor ||
      members.members.length !== expected.size ||
      members.members.some((id) => !expected.has(id))
    )
      throw new Error("Unexpected test channel membership");
  }
  /** Startup check: the pilot workspace, bot and private channel are intact. */
  async scope() {
    await this.pilot(await this.identity());
  }
  /** Throws unless `channel` is a conversation the bot may write into now. */
  async destination(channel) {
    const access = this.access();
    // Refuse locally before any network call.
    if (!admitsConversation(access, channel)) throw new Error("Outside pilot");
    const auth = await this.identity();
    if (channel === PILOT_CHANNEL) return this.pilot(auth);
    if (admitsChannel(access, channel)) {
      const { channel: info } = await this.api("conversations.info", {
        channel,
      });
      if (info.is_archived || !info.is_member || info.is_im)
        throw new Error("Configured channel is not active for the bot");
      return;
    }
    const { channel: info } = await this.api("conversations.info", { channel });
    if (!info.is_im || !admitsUser(access, info.user))
      throw new Error("Direct message is not with an admitted person");
  }
  async post(draft) {
    await this.destination(draft.channel);
    return this.api("chat.postMessage", {
      channel: draft.channel,
      text: draft.text,
      thread_ts: draft.thread_ts || undefined,
      blocks: draft.blocks || undefined,
      unfurl_links: false,
      unfurl_media: false,
    });
  }
  async update(ts, draft) {
    if (!/^\d+\.\d+$/.test(String(ts))) throw new Error("Outside pilot");
    await this.destination(draft.channel);
    // Slack permits editing only messages owned by this bot. Caller supplies a journaled receipt.
    return this.api("chat.update", {
      channel: draft.channel,
      ts,
      text: draft.text,
      blocks: draft.blocks || [],
    });
  }
  /** Slash-command and ephemeral replies go only to Slack's own response URL. */
  async respond(responseUrl, body) {
    const url = new URL(responseUrl);
    if (url.protocol !== "https:" || url.hostname !== "hooks.slack.com")
      throw new Error("Unexpected response URL");
    const response = await this.fetcher(url.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error(`Slack response HTTP ${response.status}`);
  }
  async openView(triggerId, view) {
    await this.identity();
    return this.api("views.open", { trigger_id: triggerId, view });
  }
  async publishHome(user, view) {
    if (!this.access().home || !admitsUser(this.access(), user))
      throw new Error("Home tab is not enabled for this person");
    await this.identity();
    return this.api("views.publish", { user_id: user, view });
  }
  /** One welcome DM to a new member; requires the explicit welcome switch. */
  async welcome(user, draft) {
    if (!this.access().welcome || !/^[UW][A-Z0-9]{6,}$/.test(String(user)))
      throw new Error("Welcome messages are off");
    await this.identity();
    const { channel } = await this.api("conversations.open", { users: user });
    return this.api("chat.postMessage", {
      channel: channel.id,
      text: draft.text,
      blocks: draft.blocks || undefined,
      unfurl_links: false,
      unfurl_media: false,
    });
  }
  async unfurl(target, unfurls) {
    if (!this.access().unfurl) throw new Error("Link previews are off");
    await this.destination(target.channel);
    return this.api("chat.unfurl", {
      channel: target.channel,
      ts: target.ts,
      unfurls,
    });
  }
  /** Read-only inventory of public channels (no history). */
  async listPublicChannels() {
    const channels = [];
    let cursor = "";
    for (let page = 0; page < 50; page++) {
      const result = await this.api("conversations.list", {
        types: "public_channel",
        exclude_archived: "true",
        limit: 200,
        cursor: cursor || undefined,
      });
      channels.push(...result.channels);
      cursor = result.response_metadata?.next_cursor || "";
      if (!cursor) break;
    }
    return channels;
  }
}
