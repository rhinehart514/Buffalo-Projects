/**
 * An experiment (12/26), off until Jacob sets CAPABILITIES_OPEN: `1` opens
 * every capability, or a comma-separated list opens those by name. Off, places
 * to sell runs exactly as it did and nothing else here can be reached.
 */
export function capabilityOpen(name: string): boolean {
  const open = process.env["CAPABILITIES_OPEN"]?.trim() ?? "";
  return (
    open === "1" ||
    open
      .split(",")
      .map((each) => each.trim())
      .includes(name)
  );
}
