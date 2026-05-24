import type { ClinicSettings } from "@/types/user";

export const SHARE_EXPIRY_OPTIONS = [
  { days: 7, label: "7 days" },
  { days: 14, label: "14 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 0, label: "Never" },
] as const;

export const DEFAULT_SHARE_EXPIRY_DAYS = 30;

export function getDefaultShareExpiryDays(settings: ClinicSettings): number {
  const d = settings.defaultShareExpiryDays;
  if (d === 0) return 0;
  if (typeof d === "number" && d > 0) return d;
  return DEFAULT_SHARE_EXPIRY_DAYS;
}

/** Returns expiry Date or undefined when links do not expire. */
export function computeShareExpiresAt(
  settings: ClinicSettings,
  now: Date = new Date(),
  overrideDays?: number,
): Date | undefined {
  const days =
    overrideDays !== undefined ? overrideDays : getDefaultShareExpiryDays(settings);
  if (days <= 0) return undefined;
  const exp = new Date(now);
  exp.setDate(exp.getDate() + days);
  return exp;
}

export function daysUntilShareExpiry(expiresAt: Date | undefined, now: Date = new Date()): number | null {
  if (!expiresAt) return null;
  const ms = expiresAt.getTime() - now.getTime();
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

export function formatShareExpiry(expiresAt: Date | undefined): string {
  if (!expiresAt) return "No expiry";
  const left = daysUntilShareExpiry(expiresAt);
  if (left !== null && left < 0) return "Expired";
  if (left !== null && left <= 60) {
    return left === 0 ? "Expires today" : `Expires in ${left} day${left === 1 ? "" : "s"}`;
  }
  return `Expires ${expiresAt.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  })}`;
}

export function isShareExpired(
  expiresAt: Date | undefined,
  now: Date = new Date(),
): boolean {
  if (!expiresAt) return false;
  return expiresAt.getTime() < now.getTime();
}
