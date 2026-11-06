import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyBuilderSubject,
  getCalendarCredentials,
  clearCalendarCredentials,
} = vi.hoisted(() => ({
  verifyBuilderSubject: vi.fn(),
  getCalendarCredentials: vi.fn(),
  clearCalendarCredentials: vi.fn(),
}));

vi.mock("@/builders/requestAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/services/calendarService", () => ({
  getCalendarCredentials,
  clearCalendarCredentials,
}));

import { DELETE, GET } from "../route";

describe("Google Calendar compatibility route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyBuilderSubject.mockResolvedValue({ uid: "builder-1" });
    clearCalendarCredentials.mockResolvedValue(undefined);
  });

  it("reports saved connection status without offering automation", async () => {
    getCalendarCredentials.mockResolvedValue({
      googleCalendarRefreshToken: "encrypted-token",
      googleCalendarEmail: "owner@example.com",
    });

    const response = await GET(
      new Request(
        "https://buffaloprojects.com/api/google/connect?action=status",
      ),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      connected: true,
      email: "owner@example.com",
      importsPaused: true,
    });
  });

  it("fails closed instead of starting a dead OAuth callback", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/api/google/connect"),
    );

    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({
      error: "Google Calendar imports are paused",
    });
    expect(getCalendarCredentials).not.toHaveBeenCalled();
  });

  it("lets the owner remove a saved credential", async () => {
    const response = await DELETE(
      new Request("https://buffaloprojects.com/api/google/connect", {
        method: "DELETE",
      }),
    );

    expect(response.status).toBe(200);
    expect(clearCalendarCredentials).toHaveBeenCalledWith("builder-1");
  });

  it("requires authentication", async () => {
    verifyBuilderSubject.mockResolvedValue(null);

    const response = await GET(
      new Request(
        "https://buffaloprojects.com/api/google/connect?action=status",
      ),
    );

    expect(response.status).toBe(401);
    expect(getCalendarCredentials).not.toHaveBeenCalled();
  });
});
