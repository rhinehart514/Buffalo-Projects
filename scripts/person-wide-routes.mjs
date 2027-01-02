import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

/*
 * An address that answers across a person's projects can tell a key limited
 * to some of them about the rest. Every handler under apps/web/app/api that
 * takes a key and names no project goes through personRoute
 * (projectRecord/http.ts), is for a signed-in person only, or is listed here
 * with what keeps its answer to the projects the key reaches.
 */
export const KEPT_TO_REACH = {
  "GET agent-keys/self": "the key's own name and scopes, and nothing of its person's",
  "GET agents": "readAgents lists what shares a project with the key",
  "GET agents/calls": "readAgentCalls, by the same reach",
  "GET agents/roles": "readRoles asks personWideRefusal",
  "POST agents/roles": "draftRole asks personWideRefusal",
  "PUT agents/roles": "syncRoles asks personWideRefusal",
  "GET capabilities/[name]": "the kernel asks each capability's own scope and reach",
  "POST capabilities/[name]": "the kernel asks each capability's own scope and reach",
  "GET capabilities/asks": "kernel.waiting answers a person, never a key",
  "POST capabilities/asks": "kernel.decide answers a person, never a key",
  "GET handoffs": "readWaiting authorizes each project and keeps finished lines to the key's",
  "POST handoffs": "createSteps authorizes each step's project",
  "GET handoffs/[handoffId]": "readHandoff authorizes its project",
  "GET projects": "readPortfolio keeps to the key's projects",
  "POST projects": "startProject: assertCanStart, and planStart never names another project",
  "POST projects/added": "readAddedAcross authorizes each project",
  "GET projects/lookup": "findProjectBySource authorizes the project it finds",
  "POST projects/plan": "planStart and listTeams keep to reach; wants ask personWideRefusal",
  "GET queue": "readQueue keeps to the key's projects",
  "GET teams": "listTeams keeps to the teams the key's projects are in",
  "POST teams/asks": "askTeamChange only asks its person, and authorizes each project",
  "GET teams/[teamId]": "teamsReached, then the key's rows only",
  "POST teams/[teamId]/asks": "askTeamChange only asks its person, and authorizes each project",
  "GET teams/[teamId]/changes": "teamsReached, then the key's projects only",
  "PUT teams/[teamId]/values": "writeValue, on a team and project the key reaches",
};

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const TAKES_KEY = /\b(?:recordRoute|authenticateRecord)\b/u;
const TOP_LEVEL = /^(?:export )?(?:default )?(?:async )?(?:const|let|var|class|function\*?) +(?:\{[^}]*\}|(\w+))/gmu;

/** The parts of an `{ a, b as c }` list: what it is called here, and outside. */
const listed = (list) =>
  list.split(",").flatMap((part) => {
    const [, name, as] = /^\s*(?:type )?(\w+)(?:\s+as\s+(\w+))?\s*$/u.exec(part) ?? [];
    return name ? [{ name, as: as ?? name }] : [];
  });

/**
 * One route file's handlers that take a key and neither refuse nor say how
 * they keep to its reach. A handler is followed through what it names in its
 * own file, so a helper, an alias or an export list hides nothing.
 */
export function personWideHandlers(route, source) {
  if (route.split("/").includes("[projectId]")) return [];
  const text = source.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gmu, "");
  // Handlers that live in another file can't be read here.
  const elsewhere = [...text.matchAll(/^export (?:\*|\{([^}]*)\}) from/gmu)].flatMap(([, list]) =>
    list === undefined ? ["*"] : listed(list).map(({ as }) => as).filter((as) => METHODS.includes(as)));
  const found = new Set(elsewhere);
  if (TAKES_KEY.test(text)) {
    const names = ["recordRoute", "authenticateRecord"];
    for (const [, list] of text.matchAll(/^import \{([^}]*)\}/gmu)) {
      names.push(...listed(list).filter(({ name, as }) => names.includes(name) && as !== name).map(({ as }) => as));
    }
    const body = text.replace(/^import [\s\S]*?;$/gmu, "");
    const starts = [...body.matchAll(TOP_LEVEL)];
    const parts = starts.map((match, index) => ({
      names: match[1] ? [match[1]] : listed(/\{([^}]*)\}/u.exec(match[0])[1].replaceAll(":", " as ")).map(({ as }) => as),
      exported: match[0].startsWith("export"),
      text: body.slice(match.index + match[0].length, starts[index + 1]?.index),
    }));
    const mentions = (part, name) => new RegExp(`\\b${name}\\b`, "u").test(part.text);
    // Each way in with a key needs its own personOnly.
    const ways = (part) => names.reduce((sum, name) => sum + [...part.text.matchAll(new RegExp(`\\b${name}\\b`, "gu"))].length, 0);
    const open = new Set(parts.filter((part) => ways(part) > [...part.text.matchAll(/\bpersonOnly: true\b/gu)].length));
    for (let size = -1; size !== open.size; ) {
      size = open.size;
      const openNames = [...open].flatMap((part) => part.names);
      for (const part of parts) {
        if (openNames.some((name) => mentions(part, name))) open.add(part);
      }
    }
    const aliases = [...body.matchAll(/^export \{([^}]*)\}(?! from)/gmu)].flatMap(([, list]) => listed(list));
    for (const part of open) {
      for (const name of part.names) {
        if (part.exported && METHODS.includes(name)) found.add(name);
        for (const alias of aliases) {
          if (alias.name === name && METHODS.includes(alias.as)) found.add(alias.as);
        }
      }
    }
  }
  return [...found].map((method) => `${method} ${route}`);
}

/** Files that aren't a route and open a request by key, each with why its routes need no check of their own. */
export const KEY_READERS = {
  "src/projectRecord/http.ts": "recordRoute, authenticateRecord and personRoute themselves",
  "src/projectRecord/oauthWiring.ts": "for a signed-in person only",
  "src/adapters/mcp/endpoint.ts": "MCP: each tool authorizes its own call",
};

/** A helper in another file that takes a key would hide a route from the check above. */
export function keyReaderErrors(files, kept = KEY_READERS) {
  return files
    .filter(({ path, text }) => !Object.hasOwn(kept, path) && TAKES_KEY.test(text.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gmu, "")))
    .map(({ path }) => `apps/web/${path} takes an agent's key for a route, where the person-wide check can't see it. Call recordRoute or personRoute in the route file, or say in scripts/person-wide-routes.mjs (KEY_READERS) why it is safe`);
}

/** What to fix: a handler nobody vouched for, or a line here for one that is gone. */
export function personWideErrors(files, kept = KEPT_TO_REACH) {
  const found = files.flatMap(({ route, text }) => personWideHandlers(route, text));
  return [
    ...found
      .filter((name) => !Object.hasOwn(kept, name))
      .map((name) => `apps/web/app/api: ${name} takes an agent's key and names no project, so a key limited to some projects could read past them. Use personRoute (projectRecord/http.ts), make it personOnly, or say in scripts/person-wide-routes.mjs what keeps it to the key's reach`),
    ...Object.keys(kept)
      .filter((name) => !found.includes(name))
      .map((name) => `scripts/person-wide-routes.mjs: remove "${name}"; no such handler needs it`),
  ];
}

/** Every file that could hold a helper a route takes its key through: apps/web/src, and what sits beside a route. */
export function sourceFiles(root) {
  const web = join(root, "apps/web");
  return ["src", "app"].map((folder) => join(web, folder)).filter((folder) => existsSync(folder)).flatMap((folder) =>
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.tsx?$/u.test(entry.name) && !/\.test\.tsx?$|^route\.tsx?$/u.test(entry.name))
      .map((entry) => {
        const path = join(entry.parentPath, entry.name);
        return { path: relative(web, path), text: readFileSync(path, "utf8") };
      }));
}

/** Every route file under apps/web/app/api, by its path from there. */
export function routeFiles(root) {
  const api = join(root, "apps/web/app/api");
  return existsSync(api)
    ? readdirSync(api, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && /^route\.tsx?$/u.test(entry.name))
        .map((entry) => ({
          route: relative(api, entry.parentPath),
          text: readFileSync(join(entry.parentPath, entry.name), "utf8"),
        }))
    : [];
}
