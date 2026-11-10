import { URL } from "node:url";
const TOPICS = {
  tech: /\b(tech(?:nology)?|software|coding|code|developer|programming|cybersecurity|robotics|artificial intelligence|(?<![a-z'])AI|hackathon)\b/i,
  startup: /\b(startup|founder|entrepreneur|venture|pitch)\b/i,
  networking: /\b(networking|network|coffee|meetup)\b/i,
};
function canonical(value) {
  try {
    const url = new URL(value),
      host = url.hostname.replace(/^www\./, "");
    const meetup =
      host === "meetup.com" && url.pathname.match(/\/events\/(\d+)/);
    if (meetup) return "meetup:" + meetup[1];
    const ticket =
      /(^|\.)eventbrite\./.test(host) &&
      url.pathname.match(/(?:tickets-|\/e\/)(\d+)\/?$/);
    if (ticket) return "eventbrite:" + ticket[1];
    for (const key of [...url.searchParams.keys()])
      if (/^(utm_|fbclid|gclid|ref$|aff$)/.test(key))
        url.searchParams.delete(key);
    url.searchParams.sort();
    return (
      (host === "lu.ma" ? "luma.com" : host) +
      url.pathname.replace(/\/$/, "") +
      url.search
    );
  } catch {
    return "";
  }
}
const normalized = (value) =>
  String(value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replaceAll("&", "and")
    .replace(/[^a-z0-9]/g, "");
function sameEvent(a, b) {
  if (a.date !== b.date) return false;
  const left = canonical(a.registration),
    right = canonical(b.registration);
  if (left && left === right) return true;
  const sameTitle = normalized(a.title) === normalized(b.title);
  const [hostA, hostB] = [normalized(a.organizer), normalized(b.organizer)];
  const sameHost =
    hostA &&
    hostB &&
    (hostA === hostB ||
      (Math.min(hostA.length, hostB.length) >= 10 &&
        (hostA.includes(hostB) || hostB.includes(hostA))));
  // Do not collapse generic names belonging to distinct known organizers.
  return sameTitle && (sameHost || !a.organizer || !b.organizer);
}
export function mergeEvents(pulse, buffalo, topic) {
  const seen = [];
  for (const event of [...pulse, ...buffalo]) {
    const match = seen.find((item) => sameEvent(item, event));
    if (match) {
      match.search += " " + event.search;
      continue;
    }
    seen.push({ ...event });
  }
  const matches = seen.filter(
    (event) => topic === "all" || TOPICS[topic].test(event.search),
  );
  return matches.sort(
    (a, b) =>
      (a.origin === "WNY Pulse" ? 0 : 1) - (b.origin === "WNY Pulse" ? 0 : 1) ||
      a.date.localeCompare(b.date) ||
      a.title.localeCompare(b.title),
  );
}

/** One representative per event/series, after source priority and hard filters. */
export function distinctEvents(events) {
  const selected = [];
  for (const event of events) {
    const duplicate = selected.some((item) => {
      const a = canonical(item.registration),
        b = canonical(event.registration);
      if (a && a === b) return true;
      return (
        normalized(item.title) === normalized(event.title) &&
        normalized(item.organizer) === normalized(event.organizer)
      );
    });
    if (!duplicate) selected.push(event);
  }
  return selected;
}
