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
});
