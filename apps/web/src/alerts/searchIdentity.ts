import { ALERT_LAYERS, type AlertLayer } from "./contracts";

export function canonicalAlertQuery(query: string): string {
  return query.trim().replace(/\s+/gu, " ").toLowerCase();
}

export function sameAlertQuery(left: string, right: string): boolean {
  return canonicalAlertQuery(left) === canonicalAlertQuery(right);
}

export function alertLayers(layers: readonly string[]): AlertLayer[] {
  const selected = layers.filter((layer): layer is AlertLayer =>
    (ALERT_LAYERS as readonly string[]).includes(layer),
  );
  return selected.length ? selected : [...ALERT_LAYERS];
}

export function narrowAlertLayers(
  selected: readonly AlertLayer[],
  requested: readonly string[],
): AlertLayer[] {
  const relevant = requested.filter((layer): layer is AlertLayer =>
    (ALERT_LAYERS as readonly string[]).includes(layer),
  );
  const narrowed = relevant.length
    ? selected.filter((layer) => relevant.includes(layer))
    : [...selected];
  return narrowed.length ? narrowed : [...selected];
}
