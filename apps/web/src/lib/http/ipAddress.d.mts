export function parseIPv4(host: string): readonly number[] | null;
export function parseIPv6(host: string): readonly number[] | null;
export function isBlockedIPv4(octets: readonly number[]): boolean;
