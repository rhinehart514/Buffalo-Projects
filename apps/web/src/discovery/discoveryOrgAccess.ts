export type DiscoveryOrgActivation = {
  verified: boolean;
  mcpEnabled: boolean;
};

export function isDiscoveryOrgActive(org: DiscoveryOrgActivation): boolean {
  return org.verified && org.mcpEnabled;
}
