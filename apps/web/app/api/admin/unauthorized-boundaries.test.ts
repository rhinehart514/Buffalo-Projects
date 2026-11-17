import { describe, expect, it } from "vitest";

import { GET as listBuilders } from "./builders/route";
import { DELETE as deleteBuilder } from "./builders/[uid]/route";
import { POST as setBuilderSuspension } from "./builders/[uid]/suspend/route";
import { GET as listInterests } from "./cohort/interests/route";
import { POST as reviewEventSource } from "./event-sources/[sourceId]/route";
import {
  GET as listEmployerReads,
  POST as makeEmployerRead,
} from "./employer-reads/route";
import { POST as revokeEmployerRead } from "./employer-reads/[id]/revoke/route";
import { GET as listEventSources } from "./event-sources/route";
import { DELETE as deleteEvent } from "./events/[eventId]/route";
import { POST as actOnInboxMessage } from "./inbox/[messageId]/route";
import { GET as listInbox } from "./inbox/route";
import { GET as listEvents, POST as saveEvent } from "./events/route";
import { GET as listJobReports } from "./job-reports/route";
import { GET as listLogs } from "./logs/route";
import { GET as readOutboundClicks } from "./outbound-clicks/route";
import { GET as readSearchDemand } from "./search-demand/route";
import { GET as verifyAdmin } from "./verify/route";
import { GET as listVouches } from "./vouches/route";
import { PATCH as updateVouch } from "./vouches/[id]/route";
import { GET as listWaitlist, POST as actOnWaitlist } from "./waitlist/route";
import { POST as seedPriorWaitlist } from "./waitlist/prior/route";

const builderContext = { params: Promise.resolve({ uid: "builder-1" }) };
const vouchContext = { params: Promise.resolve({ id: "vouch-1" }) };

function request(method: string): Request {
  return new Request("https://buffaloprojects.com/api/admin", {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : "{}",
  });
}

async function expectUnauthorized(
  result: Promise<Response>,
  status = 401,
  body: { ok?: boolean; error: string } = {
    error: "Unauthorized",
  },
): Promise<void> {
  const response = await result;
  expect(response.status).toBe(status);
  await expect(response.json()).resolves.toEqual(body);
}

describe("Admin authentication boundary", () => {
  it("rejects every admin operation without an authenticated admin", async () => {
    await expectUnauthorized(listBuilders(request("GET")), 401, {
      error: "Unauthorized",
    });
    await expectUnauthorized(deleteBuilder(request("DELETE"), builderContext));
    await expectUnauthorized(
      setBuilderSuspension(request("POST"), builderContext),
    );
    await expectUnauthorized(listInterests(request("GET")));
    await expectUnauthorized(listLogs(request("GET")));
    await expectUnauthorized(listEmployerReads(request("GET")));
    await expectUnauthorized(makeEmployerRead(request("POST")));
    await expectUnauthorized(
      revokeEmployerRead(request("POST"), {
        params: Promise.resolve({ id: "a".repeat(64) }),
      }),
    );
    await expectUnauthorized(readSearchDemand(request("GET")));
    await expectUnauthorized(readOutboundClicks(request("GET")));
    await expectUnauthorized(listJobReports(request("GET")));
    await expectUnauthorized(listEventSources(request("GET")));
    await expectUnauthorized(
      reviewEventSource(request("POST"), {
        params: Promise.resolve({ sourceId: "source-1" }),
      }),
    );
    await expectUnauthorized(listEvents(request("GET")));
    await expectUnauthorized(saveEvent(request("POST")));
    await expectUnauthorized(listInbox(request("GET")));
    await expectUnauthorized(
      actOnInboxMessage(request("POST"), {
        params: Promise.resolve({ messageId: "message-1" }),
      }),
    );
    await expectUnauthorized(
      deleteEvent(request("DELETE"), {
        params: Promise.resolve({ eventId: "event-1" }),
      }),
    );
    const statusResponse = await verifyAdmin(request("GET"));
    expect(statusResponse.status).toBe(200);
    await expect(statusResponse.json()).resolves.toEqual({ isAdmin: false });
    await expectUnauthorized(listVouches(request("GET")));
    await expectUnauthorized(updateVouch(request("PATCH"), vouchContext));
    await expectUnauthorized(listWaitlist(request("GET")));
    await expectUnauthorized(actOnWaitlist(request("POST")));
    await expectUnauthorized(seedPriorWaitlist(request("POST")));
  });
});
