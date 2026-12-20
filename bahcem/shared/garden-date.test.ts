import { describe, expect, it } from "vitest";
import { getGardenDateParts, getGardenDateString, isValidGardenDate } from "./garden-date";

describe("Bahçem takvim tarihleri", () => {
  it("imkânsız günleri reddeder, geçerli artık yıl gününü kabul eder", () => {
    expect(isValidGardenDate("2026-02-31")).toBe(false);
    expect(isValidGardenDate("2026-04-31")).toBe(false);
    expect(isValidGardenDate("2024-02-29")).toBe(true);
    expect(isValidGardenDate("2025-02-29")).toBe(false);
    expect(isValidGardenDate("2026-13-01")).toBe(false);
    expect(isValidGardenDate("2026-1-01")).toBe(false);
  });

  it("tarih parçalarını Europe/Istanbul gününe göre hesaplar", () => {
    expect(getGardenDateString(new Date("2026-12-20T20:30:00.000Z"))).toBe("2026-12-20");
    expect(getGardenDateString(new Date("2026-12-20T21:30:00.000Z"))).toBe("2026-12-21");
    expect(getGardenDateParts(new Date("2026-12-31T21:30:00.000Z"))).toEqual({ year: 2027, month: 1, day: 1 });
  });
});
