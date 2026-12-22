import { expect, it } from "vitest";

import { recurringEventKey } from "./identity";

it("keeps one key per event and venue, not one per venue calendar", () => {
  const key = (seriesId: string, name: string, venue: string) =>
    recurringEventKey({ seriesId, name, venue });

  const club = key("library-programs", "LEGO Club", "Crane Branch");
  expect(key("library-programs", "Lego  Club", "Crane Branch")).toBe(club);
  expect(key("library-programs", "Book Sale", "Crane Branch")).not.toBe(club);
  expect(key("library-programs", "LEGO Club", "Central Library")).not.toBe(
    club,
  );
  // These three are renamed or moved for each date.
  expect(key("infosec-716-meetup", "January Meetup", "Seneca One")).toBe(
    key("infosec-716-meetup", "February Meetup", "Online"),
  );
});
