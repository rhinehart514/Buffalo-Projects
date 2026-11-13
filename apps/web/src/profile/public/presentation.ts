export function monogram(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }
  if (parts.length === 1) {
    return parts[0]!.slice(0, 1).toUpperCase();
  }
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

export function strongLine(
  value: string | undefined,
  minLen: number,
): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  const normalized = trimmed.toLowerCase();
  if (
    trimmed.length < minLen ||
    normalized === "building..." ||
    normalized === "builder" ||
    normalized === "student"
  ) {
    return null;
  }
  return trimmed;
}
