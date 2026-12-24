import { describe, expect, it } from "vitest";

import { isSafeUrl } from "@/lib/http/collectionUrl";
import { isPublicAddress } from "@/lib/http/publicAddress";
import { isSafeRemoteUrl } from "@/lib/http/publicFetch";

const ipv4Cases: readonly (readonly [string, boolean])[] = [
  ["0.0.0.0", false],
  ["0.255.255.255", false],
  ["1.0.0.0", true],
  ["8.8.8.8", true],
  ["9.255.255.255", true],
  ["10.0.0.0", false],
  ["10.255.255.255", false],
  ["11.0.0.0", true],
  ["100.63.255.255", true],
  ["100.64.0.0", false],
  ["100.127.255.255", false],
  ["100.128.0.0", true],
  ["126.255.255.255", true],
  ["127.0.0.0", false],
  ["127.255.255.255", false],
  ["128.0.0.0", true],
  ["169.253.255.255", true],
  ["169.254.0.0", false],
  ["169.254.169.254", false],
  ["169.254.255.255", false],
  ["169.255.0.0", true],
  ["172.15.255.255", true],
  ["172.16.0.0", false],
  ["172.31.255.255", false],
  ["172.32.0.0", true],
  ["191.255.255.255", true],
  ["192.0.0.0", false],
  ["192.0.0.255", false],
  ["192.0.1.0", true],
  ["192.0.1.255", true],
  ["192.0.2.0", false],
  ["192.0.2.255", false],
  ["192.0.3.0", true],
  ["192.88.98.255", true],
  ["192.88.99.0", false],
  ["192.88.99.255", false],
  ["192.88.100.0", true],
  ["192.167.255.255", true],
  ["192.168.0.0", false],
  ["192.168.255.255", false],
  ["192.169.0.0", true],
  ["198.17.255.255", true],
  ["198.18.0.0", false],
  ["198.19.255.255", false],
  ["198.20.0.0", true],
  ["198.51.99.255", true],
  ["198.51.100.0", false],
  ["198.51.100.255", false],
  ["198.51.101.0", true],
  ["203.0.112.255", true],
  ["203.0.113.0", false],
  ["203.0.113.255", false],
  ["203.0.114.0", true],
  ["223.255.255.255", true],
  ["224.0.0.0", false],
  ["239.255.255.255", false],
  ["240.0.0.0", false],
  ["255.255.255.255", false],
];

describe("collection and remote-fetch IP policies", () => {
  it.each(
    ipv4Cases.flatMap(([address, allowed]) => [
      [address, allowed] as const,
      [`[::ffff:${address}]`, allowed] as const,
    ]),
  )("classifies IPv4 and mapped IPv4 %s as %s", (host, allowed) => {
    const url = `https://${host}/`;
    expect(isPublicAddress(host.replace(/[[\]]/g, ""))).toBe(allowed);
    expect(isSafeUrl(url)).toBe(allowed);
    expect(isSafeRemoteUrl(new URL(url))).toBe(allowed);
  });

  it.each([
    ["::", false],
    ["::1", false],
    ["::8.8.8.8", false],
    ["::127.0.0.1", false],
    ["::ffff:808:808", true],
    ["0:0:0:0:0:FFFF:c0a8:101", false],
    ["::ffff:0:8.8.8.8", true],
    ["ff00::", false],
    ["ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff", false],
    ["feff:ffff:ffff:ffff:ffff:ffff:ffff:ffff", false],
    ["fe7f:ffff:ffff:ffff:ffff:ffff:ffff:ffff", true],
    ["fe80::", false],
    ["febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff", false],
    ["fec0::", false],
    ["fbff:ffff:ffff:ffff:ffff:ffff:ffff:ffff", true],
    ["fc00::", false],
    ["fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff", false],
    ["fe00::", true],
    ["2001:db7:ffff:ffff:ffff:ffff:ffff:ffff", true],
    ["2001:db8::", false],
    ["2001:db8:ffff:ffff:ffff:ffff:ffff:ffff", false],
    ["2001:db9::", true],
    ["ff:ffff:ffff:ffff:ffff:ffff:ffff:ffff", true],
    ["100::", false],
    ["100::ffff:ffff:ffff:ffff", false],
    ["100:0:0:1::", true],
    ["64:ff9a:ffff:ffff:ffff:ffff:ffff:ffff", true],
    ["64:ff9b::808:808", false],
    ["64:ff9b::a9fe:a9fe", false],
    ["64:ff9b:1::a00:8", false],
    ["64:ff9b:ffff:ffff:ffff:ffff:ffff:ffff", false],
    ["64:ff9c::", true],
    ["2001::", false],
    ["2001:0:ffff:ffff:ffff:ffff:ffff:ffff", false],
    ["2001:1::", true],
    ["2001:ffff:ffff:ffff:ffff:ffff:ffff:ffff", true],
    ["2002::", false],
    ["2002:ffff:ffff:ffff:ffff:ffff:ffff:ffff", false],
    ["2003::", true],
    ["2001:4860:4860::8888", true],
  ])("classifies IPv6 %s as %s", (address, allowed) => {
    const url = `https://[${address}]/`;
    expect(isPublicAddress(address)).toBe(allowed);
    expect(isSafeUrl(url)).toBe(allowed);
    expect(isSafeRemoteUrl(new URL(url))).toBe(allowed);
  });

  it.each([
    ["example.com", true],
    ["jobs_portal.example.com", true],
    ["localhost", false],
    ["jobs.localhost", false],
    ["localhost.", false],
    ["intranet", false],
    ["printer.local", false],
    ["db.internal", false],
    ["metadata.google.internal", false],
    ["metadata.google.com", false],
    ["router.home.arpa", false],
  ])("classifies the name %s as %s", (host, allowed) => {
    const url = `https://${host}/`;
    expect(isSafeUrl(url)).toBe(allowed);
    expect(isSafeRemoteUrl(new URL(url))).toBe(allowed);
  });

  it.each(["", "not an ip", "fe80::1%eth0", "1.2.3", "300.1.1.1"])(
    "never calls %j a public address",
    (address) => {
      expect(isPublicAddress(address)).toBe(false);
    },
  );
});
