import type { Metadata } from "next";

import { checkBeforeKeeping } from "./actions";

import { eventPath } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import { findEventTopic, upcomingTopicEvents } from "@/events/topics";
import { canvasFonts } from "@/fonts/funnel";
import { fundingProgramPath, listOpenFunding } from "@/funding/catalog";
import { fundingAward, fundingWhen } from "@/funding/display";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { organizationMark } from "@/organizations/marks";
import { ProjectsHome } from "@/profile/projects/ProjectsHome";
import type { Floor, FloorEvent } from "@/profile/projectsHomeContracts";
import { todayIso } from "@/time/buffaloDate";
import { logger } from "@/utils/logger";

export const metadata: Metadata = publicPageMetadata({
  title: "Your projects",
  description:
    "Say what you're building, or paste a link to what you made. It becomes your project, private to you, beside the funding and events open now.",
  path: "/projects",
});

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SHOWN = 3;

async function founderEvents(today: string): Promise<FloorEvent[]> {
  const topic = findEventTopic("startups");
  if (!topic) {
    return [];
  }
  try {
    const { events } = await readEventContext(today);
    return upcomingTopicEvents(topic, events, today)
      .slice(0, SHOWN)
      .map(({ event, date }) => ({
        id: event.id,
        name: event.name,
        host: event.host,
        date,
        path: eventPath(event),
      }));
  } catch (error) {
    logger.error("[projects] events read failed", error);
    return [];
  }
}

function floorOf(today: string, events: readonly FloorEvent[]): Floor {
  const open = listOpenFunding(today);
  return {
    programCount: open.length,
    programs: open.slice(0, SHOWN).map((program) => ({
      id: program.id,
      name: program.name,
      organizer: program.organizer.name,
      mark: organizationMark(program.organizer.name)?.src ?? null,
      award: fundingAward(program),
      when: fundingWhen(program),
      path: fundingProgramPath(program.id),
    })),
    events,
    mcpUrl: publicPageUrl("/api/agent/mcp"),
  };
}

/**
 * Your projects: one field that takes an idea or an address, and every
 * project you're on with the people and agents working on it. Private; a
 * project leaves only by a link its owner sends.
 */
export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 500) ?? "";
  const today = todayIso();
  const floor = floorOf(today, await founderEvents(today));
  return (
    <div className={canvasFonts}>
      <ProjectsHome
        floor={floor}
        start={first(params["start"])}
        keep={first(params["keep"])}
        add={first(params["add"])}
        check={checkBeforeKeeping}
      />
    </div>
  );
}
