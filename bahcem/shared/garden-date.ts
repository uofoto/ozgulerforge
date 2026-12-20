export const GARDEN_TIME_ZONE = "Europe/Istanbul";

const GARDEN_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidGardenDate(value: string): boolean {
  const match = GARDEN_DATE_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;

  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}

export function getGardenDateParts(now: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    calendar: "gregory",
    numberingSystem: "latn",
    timeZone: GARDEN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: "year" | "month" | "day") => Number(parts.find(part => part.type === type)?.value);

  return { year: value("year"), month: value("month"), day: value("day") };
}

export function getGardenDateString(now: Date = new Date()): string {
  const { year, month, day } = getGardenDateParts(now);
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
