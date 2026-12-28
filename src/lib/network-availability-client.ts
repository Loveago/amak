export const CONTROLLED_NETWORKS = [
  { key: "MTN", label: "MTN" },
  { key: "TELECEL", label: "Telecel" },
  { key: "AIRTELTIGO", label: "AT iShare" },
  { key: "AIRTELTIGO_BIGTIME", label: "AT Big Time" },
] as const;

export type NetworkAvailabilityMap = Record<string, boolean>;
export type NetworkReasonsMap = Record<string, string>;

export function normalizeNetworkKey(network: string): string {
  const upper = (network || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (upper === "AT_ISHARE" || upper === "AIRTELTIGO_ISHARE" || upper === "AT") {
    return "AIRTELTIGO";
  }
  if (upper === "AT_BIGTIME" || upper === "AIRTELTIGO_BIG_TIME" || upper === "AT_BIG_TIME") {
    return "AIRTELTIGO_BIGTIME";
  }
  if (upper === "MTN_XPRESS" || upper === "MTN_EXPRESS" || upper === "YELLO") {
    return "MTN";
  }
  return upper;
}

export function isNetworkEnabledInMap(
  network: string,
  map?: NetworkAvailabilityMap | null
): boolean {
  if (!map) return true;
  return map[normalizeNetworkKey(network)] !== false;
}

export function getNetworkDisplayLabel(network: string): string {
  const key = normalizeNetworkKey(network);
  return CONTROLLED_NETWORKS.find((n) => n.key === key)?.label ?? network;
}

export function getNetworkUnavailableReason(
  network: string,
  reasons?: NetworkReasonsMap | null
): string | null {
  if (!reasons) return null;
  const key = normalizeNetworkKey(network);
  const r = reasons[key]?.trim();
  return r || null;
}

export function getNetworkUnavailableMessage(
  network: string,
  reasons?: NetworkReasonsMap | null
): string {
  const label = getNetworkDisplayLabel(network);
  const reason = getNetworkUnavailableReason(network, reasons);
  return reason
    ? `${label} is currently unavailable: ${reason}.`
    : `${label} is currently turned off. Please try again later.`;
}
