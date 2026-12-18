import { describe, expect, it } from "vitest";

import { inquirySchema } from "@/lib/inquiry-schema";

const validInquiry = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  arrival: "2026-08-10",
  departure: "2026-08-12",
  guests: 2,
  notes: "Arriving after lunch.",
};

function issuePaths(result: ReturnType<typeof inquirySchema.safeParse>): PropertyKey[][] {
  if (result.success) {
    return [];
  }

  return result.error.issues.map((issue) => Array.from(issue.path));
}

describe("inquirySchema", () => {
  it("accepts a valid inquiry", () => {
    const result = inquirySchema.safeParse(validInquiry);

    expect(result.success).toBe(true);
  });

  it("accepts an inquiry without optional notes", () => {
    const result = inquirySchema.safeParse({
      name: "Ada Lovelace",
      email: "ada@example.com",
      arrival: "2026-08-10",
      departure: "2026-08-12",
      guests: 2,
    });

    expect(result.success).toBe(true);
  });

  it("reports every required field path", () => {
    const result = inquirySchema.safeParse({ notes: "No required fields supplied." });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toEqual(
      expect.arrayContaining([["name"], ["email"], ["arrival"], ["departure"], ["guests"]]),
    );
  });

  it("reports an invalid email at the email path", () => {
    const result = inquirySchema.safeParse({ ...validInquiry, email: "not-an-email" });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContainEqual(["email"]);
  });

  it.each([0, 21, 1.5])("rejects a guest count of %s at the guests path", (guests) => {
    const result = inquirySchema.safeParse({ ...validInquiry, guests });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContainEqual(["guests"]);
  });

  it.each([
    "2026-02-30",
    "2025-02-29",
    "2026-13-01",
    "2026-00-10",
    "2026-04-31",
    "2026-1-01",
    "2026-01-01T00:00:00Z",
    "not-a-date",
  ])("rejects the invalid native date %s", (arrival) => {
    const result = inquirySchema.safeParse({ ...validInquiry, arrival });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContainEqual(["arrival"]);
  });

  it("rejects an invalid departure date at the departure path", () => {
    const result = inquirySchema.safeParse({ ...validInquiry, departure: "2026-02-30" });

    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContainEqual(["departure"]);
  });

  it.each(["2026-08-10", "2026-08-09"])(
    "requires departure to be strictly after arrival when departure is %s",
    (departure) => {
      const result = inquirySchema.safeParse({ ...validInquiry, departure });

      expect(result.success).toBe(false);
      expect(issuePaths(result)).toContainEqual(["departure"]);
    },
  );

  it("accepts a valid leap day without depending on the local timezone", () => {
    const result = inquirySchema.safeParse({
      ...validInquiry,
      arrival: "2024-02-29",
      departure: "2024-03-01",
    });

    expect(result.success).toBe(true);
  });
});
