export function freezeDeep<T>(
  value: T,
  seen: WeakSet<object> = new WeakSet(),
): T {
  if (typeof value !== "object" || value === null || seen.has(value)) {
    return value;
  }
  seen.add(value);
  for (const nested of Object.values(value)) {
    freezeDeep(nested, seen);
  }
  Object.freeze(value);
  return value;
}
