import { CHANNEL, fingerprint } from "./approval.mjs";
import { SOURCE } from "../../events/wnyPulse/read.mjs";
const safe = (value) =>
  String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/[*_~`|]/g, "");

const NY = "America/New_York";
const monthDay = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});
const weekdayDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
});
const clockTime = new Intl.DateTimeFormat("en-US", {
  timeZone: NY,
  hour: "numeric",
  minute: "2-digit",
});
const nyDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: NY,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const isoDay = (value) => new Date(value + "T12:00:00Z");

/** "Nov 10", "Nov 10–15" or "Nov 30–Dec 3" for a New York date window. */
export function windowLabel(from, to) {
  if (from === to) return weekdayDate.format(isoDay(from));
  const [a, b] = [monthDay.format(isoDay(from)), monthDay.format(isoDay(to))];
  return a.split(" ")[0] === b.split(" ")[0]
    ? `${a}–${b.split(" ")[1]}`
    : `${a}–${b}`;
}

/** Source date wording, with a leading ISO date made readable ("2026-11-10 8:30 AM" → "Tue, Nov 10, 8:30 AM"). */
export function readableDate(label) {
  const text = String(label ?? "");
  const match = text.match(/^(\d{4}-\d{2}-\d{2})\b\s*(.*)$/);
  if (!match) return text;
  return (
    weekdayDate.format(isoDay(match[1])) + (match[2] ? ", " + match[2] : "")
  );
}

/** When the listings were last read, as "11:06 AM" today or "Nov 9, 11:06 AM" before. */
export function checkedLabel(times, now = new Date()) {
  const valid = times.map((time) => Date.parse(time)).filter(Number.isFinite);
  if (!valid.length) return null;
  const oldest = new Date(Math.min(...valid));
  const time = clockTime.format(oldest);
  return nyDay.format(oldest) === nyDay.format(now)
    ? time
    : `${monthDay.format(isoDay(nyDay.format(oldest)))}, ${time}`;
}

export function presentEvents(result) {
  if (result.help)
    return {
      channel: CHANNEL,
      source: SOURCE,
      checkedAt: new Date().toISOString(),
      text: result.help,
    };
  const { criteria, matches, notes } = result;
  const limit = criteria.limit || 6;
  const header = criteria.ours
    ? "Buffalo Projects build nights"
    : `${criteria.reference ? `Similar to ${criteria.reference.title}` : criteria.topic === "all" ? "Upcoming" : criteria.topic === "tech" ? "Tech" : criteria.topic === "startup" ? "Startup" : "Networking"}${criteria.reference ? "" : " events"} · ${windowLabel(criteria.from, criteria.to)}`.slice(
        0,
        150,
      );
  const filters = [criteria.admission, criteria.format]
    .filter(Boolean)
    .join(" · ");
  const lines = [
    safe(header),
    criteria.ours
      ? "Free · no registration · holiday weeks are skipped"
      : "WNY Pulse first · Buffalo Projects fills gaps" +
        (filters ? " · " + filters : ""),
    ...notes,
  ];
  if (filters)
    lines.push(
      "Only listings explicitly stating the requested price or format are included.",
    );
  const blocks = [
    { type: "header", text: { type: "plain_text", text: header } },
    {
      type: "context",
      elements: [{ type: "plain_text", text: lines.slice(1).join("\n") }],
    },
  ];
  const featured = matches.slice(0, limit).find((event) => event.image);
  for (const event of matches.slice(0, limit)) {
    const detail = `*<${event.url}|${safe(event.title).slice(0, 250)}>*\n${safe(readableDate(event.dateLabel))} · ${safe(event.virtual ? "Online" : event.location || "Location not listed")}\n${[...new Set([safe(event.organizer), event.origin].filter(Boolean))].join(" · ")}`;
    lines.push(detail);
    blocks.push(
      { type: "divider" },
      {
        type: "section",
        text: { type: "mrkdwn", text: detail, verbatim: true },
      },
    );
    if (event === featured)
      blocks.push({
        type: "image",
        image_url: event.image,
        alt_text: `Event image: ${event.title}`.slice(0, 2000),
      });
  }
  if (!matches.length) {
    lines.push(
      notes.length === 2
        ? "Could not check either source. Please try again later."
        : `No matching listings for ${windowLabel(criteria.from, criteria.to)}. ${
            criteria.admission || criteria.format
              ? `Try “${criteria.topic === "all" ? "" : criteria.topic + " "}events ${criteria.from === criteria.to ? "this week" : "next week"}” without the ${[criteria.admission, criteria.format].filter(Boolean).join(" and ")} filter.`
              : criteria.topic !== "all"
                ? `Try “events ${criteria.from === criteria.to ? "this week" : "next week"}” to see every topic.`
                : "Try “events next week”."
          }`,
    );
    blocks.push({
      type: "section",
      text: { type: "plain_text", text: lines.at(-1) },
    });
  }
  const checked = checkedLabel(
    matches.slice(0, limit).map((event) => event.checkedAt),
  );
  const footer = `Showing ${Math.min(limit, matches.length)} of ${matches.length} matches by date, not ranked${checked ? `. Listings checked ${checked}` : ""}. Confirm details with the organizer. <${SOURCE}|WNY Pulse> · <https://buffaloprojects.com/events|Buffalo Projects>`;
  lines.push(footer);
  blocks.push({
    type: "context",
    elements: [{ type: "mrkdwn", text: footer }],
  });
  const draft = {
    channel: CHANNEL,
    source: SOURCE,
    criteria,
    checkedAt: new Date().toISOString(),
    text: lines.join("\n\n"),
    blocks,
  };
  return { ...draft, sha256: fingerprint(draft) };
}

const BP_JOBS = "https://buffaloprojects.com/jobs";
const BP_EVENTS = "https://buffaloprojects.com/events";

/** Exactly the posted amount: cents kept when the employer gave them. */
const money = (value, currency) =>
  (currency && currency !== "USD" ? currency + " " : "$") +
  Number(value).toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(Number(value)) ? 0 : 2,
    maximumFractionDigits: 2,
  });
const PERIODS = {
  hour: "an hour",
  day: "a day",
  week: "a week",
  month: "a month",
  year: "a year",
};

/** Posted pay only, in the posting's own period. */
export function payLine(pay) {
  if (!pay) return null;
  const { min, max, period, currency } = pay;
  const range =
    min != null && max != null && max !== min
      ? `${money(min, currency)}–${money(max, currency)}`
      : min != null
        ? money(min, currency) + (max == null ? "+" : "")
        : `up to ${money(max, currency)}`;
  return `${range} ${PERIODS[period] || ""}`.trim();
}

const MODES = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" };
const SECTOR_NAMES = {
  healthcare: "healthcare",
  education: "education",
  manufacturing: "manufacturing",
  construction_trades: "construction and trades",
  finance_insurance: "finance and insurance",
  nonprofit_community: "nonprofit",
  public_service: "public service",
  retail_hospitality_food: "retail and hospitality",
  logistics_transportation: "logistics",
  media: "media",
  arts_culture: "arts and culture",
  energy_utilities: "energy",
};
const KIND_NAMES = {
  internship: "Internships",
  apprenticeship: "Apprenticeships",
  contract: "Contract work",
  temporary: "Temporary jobs",
  civil_service_job: "Civil service jobs",
};

export function describeJobCriteria(criteria) {
  const parts = [
    criteria.workMode && MODES[criteria.workMode],
    criteria.seniority && `${criteria.seniority}-level`,
    criteria.techOnly && "tech",
    criteria.sector && SECTOR_NAMES[criteria.sector],
    criteria.role,
  ].filter(Boolean);
  const noun = KIND_NAMES[criteria.opportunityKind] || "jobs";
  const head = parts.length ? `${parts.join(" ")} ${noun.toLowerCase()}` : noun;
  const tail = [
    criteria.employer && `at ${criteria.employer}`,
    criteria.location && `in ${criteria.location}`,
    criteria.payLabel && `posted pay ${criteria.payLabel}`,
    criteria.noDegreeRequired && "no degree required",
  ].filter(Boolean);
  const text = [head, ...tail].join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function presentJobs(result) {
  const { criteria, matches, total, notes } = result;
  const limit = criteria.limit || 6;
  const shown = matches.slice(0, limit);
  const header = describeJobCriteria(criteria).slice(0, 150);
  const lines = [safe(header), ...notes];
  const blocks = [
    { type: "header", text: { type: "plain_text", text: header } },
  ];
  if (notes.length)
    blocks.push({
      type: "context",
      elements: [{ type: "plain_text", text: notes.join("\n") }],
    });
  for (const job of shown) {
    const where = [MODES[job.workMode], job.location]
      .filter(Boolean)
      .join(" · ");
    const detail = [
      `*<${job.url}|${safe(job.title).slice(0, 250)}>*`,
      [
        safe(job.employer || "Employer not listed"),
        safe(where || "Location not listed"),
      ].join(" · "),
      payLine(job.pay) ? `Posted pay: ${safe(payLine(job.pay))}` : null,
    ]
      .filter(Boolean)
      .join("\n");
    lines.push(detail);
    blocks.push(
      { type: "divider" },
      {
        type: "section",
        text: { type: "mrkdwn", text: detail, verbatim: true },
      },
    );
  }
  if (result.unavailable) {
    const text = `Searching by employer or job board (“${safe(result.unavailable.filter)}”) isn't switched on yet, so I didn't search rather than show other employers' jobs. Try “${safe(result.unavailable.phrase === "jobs" ? "jobs in Buffalo" : result.unavailable.phrase)}” for now.`;
    return {
      channel: CHANNEL,
      criteria,
      text,
      blocks: [{ type: "section", text: { type: "mrkdwn", text } }],
    };
  }
  if (!shown.length) {
    const wider = result.wider;
    lines.push(
      wider
        ? wider.phrase === "jobs"
          ? `No open listings match this right now. Browse everything at <${BP_JOBS}|buffaloprojects.com/jobs>, or ask for a role or town.`
          : `Nothing open matches all of that right now. Without ${wider.without} there ${wider.total === 1 ? "is 1 opening" : `are ${wider.total} openings`}: ask “${safe(wider.phrase)}”.`
        : "No open listings match this right now. Try fewer filters, like “remote software jobs” or “jobs in Buffalo”.",
    );
    blocks.push({
      type: "section",
      text: { type: "plain_text", text: lines.at(-1) },
    });
  }
  const footer = `Showing ${shown.length} of ${total} matching openings, newest first. Pay appears only when the employer posted it. Apply on the employer's site. <${BP_JOBS}|Buffalo Projects jobs>`;
  lines.push(footer);
  blocks.push({
    type: "context",
    elements: [{ type: "mrkdwn", text: footer }],
  });
  return { channel: CHANNEL, criteria, text: lines.join("\n\n"), blocks };
}

const STATUS = {
  open: "Open",
  rolling: "Rolling",
  closed: "Closed",
  unknown: "Status not stated",
};

export function presentResources(result) {
  if (!result.available) {
    const text = `I can't search programs and funding from Slack yet. Buffalo Projects lists source-checked starting points at <https://buffaloprojects.com/start|buffaloprojects.com/start>.`;
    return {
      channel: CHANNEL,
      criteria: result.criteria,
      text,
      blocks: [{ type: "section", text: { type: "mrkdwn", text } }],
    };
  }
  const header = "Programs and funding to look at";
  const lines = [header, ...result.notes];
  const blocks = [
    { type: "header", text: { type: "plain_text", text: header } },
  ];
  for (const entry of result.matches.slice(0, result.criteria.limit || 5)) {
    const detail = [
      `*<${entry.url}|${safe(entry.name).slice(0, 250)}>*${entry.provider ? " · " + safe(entry.provider) : ""}`,
      entry.summary ? safe(entry.summary).slice(0, 300) : null,
      [
        entry.status ? STATUS[entry.status] || null : null,
        entry.deadline ? `Deadline ${entry.deadline}` : null,
        entry.reviewedAt ? `Reviewed ${entry.reviewedAt}` : null,
      ]
        .filter(Boolean)
        .join(" · ") || null,
    ]
      .filter(Boolean)
      .join("\n");
    lines.push(detail);
    blocks.push(
      { type: "divider" },
      {
        type: "section",
        text: { type: "mrkdwn", text: detail, verbatim: true },
      },
    );
  }
  if (!result.matches.length) {
    lines.push("No reviewed starting points match that yet.");
    blocks.push({
      type: "section",
      text: { type: "plain_text", text: lines.at(-1) },
    });
  }
  const footer =
    "Starting points, not eligibility decisions. Confirm requirements and deadlines on the official site.";
  lines.push(footer);
  blocks.push({
    type: "context",
    elements: [{ type: "plain_text", text: footer }],
  });
  return {
    channel: CHANNEL,
    criteria: result.criteria,
    text: lines.join("\n\n"),
    blocks,
  };
}

/**
 * Says which words of the request were not used, right under the heading, so
 * a search is never quietly wider than what was asked.
 */
export function withIgnored(draft, words) {
  if (!words?.length) return draft;
  const note = `Not used: “${safe(words.join("”, “"))}”. I only searched for what's in the heading; check each listing for the rest.`;
  const blocks = [...(draft.blocks || [])];
  const at = blocks[0]?.type === "header" ? 1 : 0;
  blocks.splice(at, 0, {
    type: "context",
    elements: [{ type: "mrkdwn", text: note }],
  });
  const lines = String(draft.text || "").split("\n\n");
  lines.splice(1, 0, note);
  return { ...draft, blocks, text: lines.join("\n\n") };
}

/** A plain text answer (help, clarification, thanks) as a Slack draft. */
export const presentText = (text) => ({
  channel: CHANNEL,
  text,
  blocks: [{ type: "section", text: { type: "mrkdwn", text } }],
});

export const FEEDBACK_BLOCK = "feedback";

/** Appends the two feedback buttons, keyed to the journaled request id. */
export function withFeedback(draft, requestId) {
  const blocks = draft.blocks?.length
    ? draft.blocks
    : [{ type: "section", text: { type: "mrkdwn", text: draft.text } }];
  return {
    ...draft,
    blocks: [
      ...blocks.filter((block) => block.block_id !== FEEDBACK_BLOCK),
      {
        type: "actions",
        block_id: FEEDBACK_BLOCK,
        elements: [
          {
            type: "button",
            action_id: "feedback:helpful",
            text: { type: "plain_text", text: "Helpful" },
            value: requestId,
          },
          {
            type: "button",
            action_id: "feedback:not_helpful",
            text: { type: "plain_text", text: "Not helpful" },
            value: requestId,
          },
        ],
      },
    ],
  };
}

/** Replaces the buttons with a short thank-you; the answer itself is unchanged. */
export function withoutFeedback(blocks, rating) {
  return [
    ...(blocks || []).filter((block) => block.block_id !== FEEDBACK_BLOCK),
    {
      type: "context",
      block_id: FEEDBACK_BLOCK,
      elements: [
        {
          type: "plain_text",
          text:
            rating === "helpful"
              ? "Thanks, marked helpful."
              : "Thanks, marked not helpful. Any note you add goes to the Buffalo Projects team.",
        },
      ],
    },
  ];
}

export function feedbackModal(requestId) {
  return {
    type: "modal",
    callback_id: "feedback:comment",
    private_metadata: requestId,
    title: { type: "plain_text", text: "What was missing?" },
    submit: { type: "plain_text", text: "Send" },
    close: { type: "plain_text", text: "Skip" },
    blocks: [
      {
        type: "input",
        block_id: "comment",
        optional: true,
        label: {
          type: "plain_text",
          text: "Optional note for the Buffalo Projects team",
        },
        element: {
          type: "plain_text_input",
          action_id: "text",
          multiline: true,
          max_length: 1000,
        },
      },
    ],
  };
}

export const WELCOME_TEXT =
  "Welcome to the WNY startup community. What are you trying to do?\nAsk me things like:\n• “tech events this week”\n• “remote software jobs” or “jobs paying over 60k in Buffalo”\n• “startup events next week”\nJust send your question here.";

export const presentWelcome = () => presentText(WELCOME_TEXT);

/** The App Home tab: this week's events, a few new jobs, and how to ask. */
export function presentHome({ events, jobs }) {
  const blocks = [
    { type: "header", text: { type: "plain_text", text: "Buffalo this week" } },
  ];
  const eventRows = events?.matches?.slice(0, 5) ?? [];
  blocks.push({ type: "section", text: { type: "mrkdwn", text: "*Events*" } });
  if (eventRows.length)
    for (const event of eventRows)
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          verbatim: true,
          text: `*<${event.url}|${safe(event.title).slice(0, 200)}>*\n${safe(readableDate(event.dateLabel))} · ${safe(event.virtual ? "Online" : event.location || "Location not listed")}`,
        },
      });
  else
    blocks.push({
      type: "context",
      elements: [
        {
          type: "plain_text",
          text: events
            ? "No listings found for this week."
            : "Events could not be checked right now.",
        },
      ],
    });
  blocks.push(
    { type: "divider" },
    { type: "section", text: { type: "mrkdwn", text: "*New jobs*" } },
  );
  const jobRows = jobs?.matches?.slice(0, 5) ?? [];
  if (jobRows.length)
    for (const job of jobRows)
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          verbatim: true,
          text: [
            `*<${job.url}|${safe(job.title).slice(0, 200)}>*`,
            [
              safe(job.employer || "Employer not listed"),
              safe(MODES[job.workMode] || job.location || ""),
            ]
              .filter(Boolean)
              .join(" · "),
            payLine(job.pay) ? `Posted pay: ${safe(payLine(job.pay))}` : null,
          ]
            .filter(Boolean)
            .join("\n"),
        },
      });
  else
    blocks.push({
      type: "context",
      elements: [
        {
          type: "plain_text",
          text: jobs
            ? "No new openings right now."
            : "Jobs could not be checked right now.",
        },
      ],
    });
  blocks.push(
    { type: "divider" },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text:
          "*Ask me*\n" +
          "Message me here, mention me in a channel, or use `/buffalo <question>`.\n• “free tech events this Saturday”\n• “remote software jobs”\n• “startup events next week”\nSend `feedback: …` any time.",
      },
    },
    {
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `Sources: <${SOURCE}|WNY Pulse> · <${BP_EVENTS}|Buffalo Projects events> · <${BP_JOBS}|jobs>. Pay appears only when the employer posted it.`,
        },
      ],
    },
  );
  return { type: "home", blocks: blocks.slice(0, 100) };
}

/** A link preview built only from the page's own published metadata. */
export function presentUnfurl(preview) {
  const section = {
    type: "section",
    text: {
      type: "mrkdwn",
      verbatim: true,
      text: `*<${preview.url}|${safe(preview.title).slice(0, 200)}>*${preview.description ? "\n" + safe(preview.description).slice(0, 300) : ""}`,
    },
  };
  if (preview.image)
    section.accessory = {
      type: "image",
      image_url: preview.image,
      alt_text: safe(preview.title).slice(0, 200),
    };
  return {
    blocks: [
      section,
      {
        type: "context",
        elements: [
          { type: "plain_text", text: `Buffalo Projects · ${preview.label}` },
        ],
      },
    ],
  };
}
