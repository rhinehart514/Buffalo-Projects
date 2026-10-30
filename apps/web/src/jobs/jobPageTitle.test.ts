import { describe, expect, it } from "vitest";

import { jobPageTitle, shortPay } from "./jobPageTitle";

describe("jobPageTitle", () => {
  it("adds town and posted pay when they fit", () => {
    expect(
      jobPageTitle({
        title: "Cashier",
        employer: "Tops Friendly Markets",
        location: "Cheektowaga, NY, US",
        pay: "$16.00 an hour",
      }),
    ).toBe("Cashier at Tops Friendly Markets, Cheektowaga · $16/hr");
    expect(
      jobPageTitle({
        title: "Store Associate",
        employer: "Tops Friendly Markets",
        location: "Cheektowaga, NY, US",
        pay: "$16.00 an hour",
      }),
    ).toBe("Store Associate at Tops Friendly Markets · $16/hr");
  });

  it("drops the town before the pay, and both before cutting the role", () => {
    expect(
      jobPageTitle({
        title: "Registered Nurse - Medical Surgical Unit",
        employer: "Kaleida Health",
        location: "Buffalo, NY, US",
        pay: "$38.50–$52.10 an hour",
      }),
    ).toBe("Registered Nurse - Medical Surgical Unit at Kaleida Health");
    expect(
      jobPageTitle({
        title: "Data Analyst",
        employer: "M&T Bank",
        location: "Buffalo, NY, US",
        pay: "$70,000–$95,000 a year",
      }),
    ).toBe("Data Analyst at M&T Bank, Buffalo · $70,000–$95,000/yr");
  });

  it("leaves pay out when there is none or it is in the employer's wording", () => {
    expect(
      jobPageTitle({
        title: "Machinist",
        employer: "Moog",
        location: "East Aurora, NY, US",
        pay: null,
      }),
    ).toBe("Machinist at Moog, East Aurora");
    expect(shortPay("$4,500 per 3 credit hour course (as posted)")).toBeNull();
  });

  it("names what sets a posting apart before pay and town", () => {
    const rn = {
      title: "Registered Nurse",
      employer: "Kaleida Health",
      location: "Dunkirk, NY, US",
      pay: "$43.29–$51.20 an hour",
    };
    expect(
      jobPageTitle({
        ...rn,
        distinctions: [{ text: "Per diem, Shift 9", town: false }],
      }),
    ).toBe("Registered Nurse (Per diem, Shift 9) at Kaleida Health");
    // The full set doesn't fit; a single fact that alone sets it apart does.
    expect(
      jobPageTitle({
        ...rn,
        distinctions: [
          { text: "Brooks Memorial Hospital, Full-time, Shift 3", town: false },
          { text: "Shift 3", town: false },
        ],
      }),
    ).toBe("Registered Nurse (Shift 3) at Kaleida Health, Dunkirk");
  });

  it("keeps the town over pay when the town is what differs", () => {
    const cook = {
      title: "Line Cook",
      employer: "Wegmans Food Markets",
      location: "Williamsville, NY, US",
      pay: "$18.50–$19.50 an hour",
    };
    expect(jobPageTitle(cook)).toBe(
      "Line Cook at Wegmans Food Markets · $18.50–$19.50/hr",
    );
    expect(
      jobPageTitle({
        ...cook,
        distinctions: [{ text: null, town: true }],
      }),
    ).toBe("Line Cook at Wegmans Food Markets, Williamsville");
  });

  it("shortens a long employer before giving up pay, town or the role", () => {
    expect(
      jobPageTitle({
        title: "Manufacturing Team Member I",
        employer: "Integer Holdings (Greatbatch; Clarence/Alden)",
        location: "Alden, NY, US",
        pay: null,
      }),
    ).toBe("Manufacturing Team Member I at Integer Holdings, Alden");
    expect(
      jobPageTitle({
        title: "Clinical Research Coordinator - Immunology",
        employer: "Roswell Park Comprehensive Cancer Center",
        location: "Buffalo, NY, US",
        pay: null,
      }),
    ).toBe("Clinical Research Coordinator - Immunology at Roswell Park…");
  });

  it("never cuts a role that runs long on its own", () => {
    const title =
      "Highway Maintenance Worker Trainee 1/Trainee 2/Highway Maintenance Worker 1 (R5 Niagara Co) PERMANENT";
    expect(
      jobPageTitle({
        title,
        employer: "NYS Department of Transportation",
        location: "Lockport, NY, US",
        pay: null,
      }),
    ).toBe(`${title} at NYS Department of Transportation`);
  });
});
