import type { WorkMode } from "./schema";

export function normalizedLocationWorkMode(value: string | null): WorkMode {
  if (!value) {
    return "unknown";
  }

  if (/\bremote\b/i.test(value)) {
    return "remote";
  }
  if (/\bhybrid\b/i.test(value)) {
    return "hybrid";
  }
  if (/\bon[- ]?site\b/i.test(value)) {
    return "onsite";
  }
  return "unknown";
}

export function collectorWorkMode(value: string | null): WorkMode | null {
  const text = value?.toLowerCase() ?? "";
  if (text.includes("remote") || text.includes("telecommute")) {
    return "remote";
  }
  if (text.includes("hybrid")) {
    return "hybrid";
  }
  if (
    text.includes("on-site") ||
    text.includes("onsite") ||
    text.includes("on site")
  ) {
    return "onsite";
  }
  return null;
}
