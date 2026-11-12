import { presentWelcome } from "./presentation.mjs";
import { linkTarget } from "./unfurl.mjs";

/**
 * The Slack surfaces that are not a question: the App Home tab, the welcome DM
 * and link previews. Each is switched on in `access.json`; admission happens
 * in `bot.mjs` before these run. Work runs in the background so Slack's
 * three-second acknowledgement is never delayed.
 */
export class SlackSurfaces {
  constructor({ journal, slack, answers, now, background }) {
    this.journal = journal;
    this.slack = slack;
    this.answers = answers;
    this.now = now;
    this.background = background;
    this.homes = new Map();
  }

  /** Publishes the App Home tab, at most once a minute per person. */
  home(user) {
    const last = this.homes.get(user);
    if (last && this.now() - last < 60_000) return false;
    this.homes.set(user, this.now());
    this.background.push(
      this.answers
        .home(new Date(this.now()))
        .then((view) => this.slack.publishHome(user, view))
        .catch(() => {}),
    );
    return true;
  }

  /** One welcome DM per new member, journaled before sending. */
  async welcome(payload) {
    if (this.journal.has(payload.event_id)) return false;
    const row = await this.journal.claim({
      id: payload.event_id,
      kind: "welcome",
      user: payload.event.user.id,
      at: this.now(),
      status: "claimed",
    });
    this.track(
      row,
      this.slack.welcome(row.user, presentWelcome()).then(() => "done"),
    );
    return true;
  }

  /** Previews of buffaloprojects.com record links pasted in admitted conversations. */
  async unfurl(payload) {
    if (this.journal.has(payload.event_id)) return false;
    const event = payload.event;
    const links = (event.links || [])
      .map((link) => ({ shared: link.url, target: linkTarget(link.url) }))
      .filter((link) => link.target)
      .slice(0, 3);
    if (!links.length) return false;
    const row = await this.journal.claim({
      id: payload.event_id,
      kind: "unfurl",
      at: this.now(),
      status: "claimed",
    });
    const work = Promise.allSettled(
      links.map((link) => this.answers.preview(link.target)),
    ).then(async (cards) => {
      const unfurls = {};
      cards.forEach((card, index) => {
        if (card.status === "fulfilled")
          unfurls[links[index].shared] = card.value;
      });
      if (!Object.keys(unfurls).length) return "skipped";
      await this.slack.unfurl(
        { channel: event.channel, ts: event.message_ts },
        unfurls,
      );
      return "done";
    });
    this.track(row, work);
    return true;
  }

  /** Records how background work ended; a failed write is “uncertain”, never retried. */
  track(row, work) {
    this.background.push(
      work
        .then((status) => {
          row.status = status;
        })
        .catch(() => {
          row.status = "uncertain";
        })
        .finally(() => this.journal.save()),
    );
  }
}
