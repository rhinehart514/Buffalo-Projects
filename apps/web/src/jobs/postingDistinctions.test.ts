import { describe, expect, it } from "vitest";

import {
  chooseDistinctions,
  distinctionPhrase,
  distinctionsByPosting,
  distinctionSentence,
  listedRequisition,
  postingDistinctions,
} from "./postingDistinctions";

// Header blocks as Kaleida's and Catholic Health's systems publish them.
const KALEIDA_LPN = `### Licensed Practical Nurse SNF

Department: HPTE SNF NU AllentownLocation: HighPointe
Location of Job: US:NY:Buffalo
Work Type: Full-Time
Scheduled Work Hours: 3pm-11pm
Shift 2

#### Job Details

Standard Hours Bi-Weekly: 75.00FTE: 1.000000
Requisition ID#: 10941
Salary Range: $29.88 -$37.87`;

const CATHOLIC_APP = `**Facility:**      Mercy Hospital of Buffalo

**Shift: Shift 3**

**Status:**     Per Diem      **FTE: 0.166667**

**Work Schedule:**  Nights with Weekend and Holiday Rotation

**Hours:**         6:00pm to 7:00am

Summary:  The Surgical Services Advanced Practice Provider is an autonomous provider.`;

const KEYBANK = `**Location:**

1017 Broadway - Buffalo, New York 14212

**Job Summary**
Be a problem solver.`;

function shorts(description: string, employmentType = "full_time" as const) {
  return postingDistinctions({ employmentType, description }).map(
    (fact) => `${fact.kind}=${fact.short}`,
  );
}

describe("postingDistinctions", () => {
  it("reads the labelled header lines a posting states, run-together or not", () => {
    expect(shorts(KALEIDA_LPN)).toEqual([
      "site=HighPointe",
      "unit=HPTE SNF NU Allentown",
      "employmentType=Full-time",
      "shift=Shift 2",
      "hours=3pm-11pm",
      "fte=1 FTE",
      "requisition=Req. 10941",
    ]);
    expect(shorts(CATHOLIC_APP, "per_diem")).toEqual([
      "site=Mercy Hospital of Buffalo",
      "employmentType=Per diem",
      "shift=Shift 3",
      "hours=6:00pm to 7:00am",
      "schedule=Nights with Weekend and Holiday Rotation",
      "fte=0.17 FTE",
    ]);
  });

  it("takes a value from the next line and keeps a street address short", () => {
    expect(shorts(KEYBANK)).toEqual([
      "site=1017 Broadway",
      "employmentType=Full-time",
    ]);
  });

  it("states nothing a posting doesn't", () => {
    expect(
      postingDistinctions({ employmentType: "unknown", description: null }),
    ).toEqual([]);
    expect(
      shorts("We are hiring. Location: Buffalo, NY Duration: 12 months"),
    ).toEqual(["employmentType=Full-time"]);
  });

  it("labels the posting's facts as the posting does", () => {
    expect(
      distinctionSentence(
        postingDistinctions({
          employmentType: "per_diem",
          description: CATHOLIC_APP,
        }),
      ),
    ).toBe(
      "Facility: Mercy Hospital of Buffalo. Shift 3. Hours: 6:00pm to 7:00am. Work Schedule: Nights with Weekend and Holiday Rotation. FTE: 0.166667.",
    );
  });
});

describe("listedRequisition", () => {
  it("takes the hiring system's id only when the listing URL shows it", () => {
    expect(
      listedRequisition(
        "R36966",
        "https://integer.wd1.myworkdayjobs.com/External/job/Alden-Plant-Alden-NY/Manufacturing-Team-Member_R36966",
      ),
    ).toBe("R36966");
    expect(
      listedRequisition(
        "CHS-42245",
        "https://chsblawsonprd-lm01.cloud.infor.com:1444/lmghr/Jobs/form/JobPosting%28CHS%2C42245%2C2%29.JobPostingDisplay",
      ),
    ).toBe("42245");
    expect(listedRequisition("abc-1234", "https://example.com/jobs/9")).toBe(
      null,
    );
  });
});

describe("chooseDistinctions", () => {
  const facts = (description: string, employmentType = "full_time" as const) =>
    postingDistinctions({ employmentType, description });

  it("takes the fewest facts, in order, that part a posting from its siblings", () => {
    const allentown = facts(KALEIDA_LPN);
    const heights = facts(
      KALEIDA_LPN.replace("Allentown", "University Heights").replace(
        "10941",
        "11568",
      ),
    );
    const evening = facts(
      KALEIDA_LPN.replace("3pm-11pm", "7a-3p")
        .replace("Shift 2", "Shift 1")
        .replace("10941", "12848"),
    );
    const chosen = chooseDistinctions(allentown, [heights, evening]);
    expect(distinctionPhrase(chosen.facts)).toBe(
      "HPTE SNF NU Allentown, Shift 2",
    );
    expect(chosen.singles.map((fact) => fact.short)).toEqual(["Req. 10941"]);
  });

  it("chooses nothing for a posting with no siblings or nothing that differs", () => {
    const one = facts(KALEIDA_LPN);
    expect(chooseDistinctions(one, [])).toEqual({ facts: [], singles: [] });
    expect(chooseDistinctions(one, [facts(KALEIDA_LPN)])).toEqual({
      facts: [],
      singles: [],
    });
  });
});

describe("distinctionsByPosting", () => {
  it("groups by the caller's key and treats the town as a fact", () => {
    const postings = [
      { id: "a", employmentType: "part_time" as const, town: "Depew" },
      { id: "b", employmentType: "part_time" as const, town: "Amherst" },
      { id: "c", employmentType: "part_time" as const, town: "Olean" },
    ];
    const chosen = distinctionsByPosting(
      postings,
      () => "line cook|wegmans",
      () => null,
      (posting) => posting.town,
    );
    expect(chosen.get("a")?.facts.map((fact) => fact.kind)).toEqual(["town"]);
    expect(chosen.get("a")?.facts[0]?.value).toBe("Depew");
  });
});
