import { describe, expect, it } from "vitest";

import { ipBucket } from "../ipBucket";

describe("ipBucket", () => {
  it("collapses IPv6 interface rotation within one /64", () => {
    const bucket = "2001:db8:abcd:12::/64";
    expect(ipBucket("2001:db8:abcd:12::1")).toBe(bucket);
    expect(ipBucket("2001:0db8:abcd:0012:dead:beef:cafe:f00d")).toBe(bucket);
    expect(ipBucket("2001:DB8:ABCD:12:1:2:3:4")).toBe(bucket);
    expect(ipBucket("[2001:db8:abcd:12::99]")).toBe(bucket);
    expect(ipBucket("2001:db8:abcd:12::99%eth0")).toBe(bucket);
  });

  it("keeps neighbouring /64s apart and expands compressed prefixes", () => {
    expect(ipBucket("2001:db8:abcd:13::1")).toBe("2001:db8:abcd:13::/64");
    expect(ipBucket("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ipBucket("::1")).toBe("0:0:0:0::/64");
  });

  it("leaves IPv4, IPv4-mapped, and malformed values unchanged", () => {
    expect(ipBucket("203.0.113.20")).toBe("203.0.113.20");
    expect(ipBucket("::ffff:203.0.113.20")).toBe("::ffff:203.0.113.20");
    expect(ipBucket("2001:db8::1::2")).toBe("2001:db8::1::2");
    expect(ipBucket("not-an-ip")).toBe("not-an-ip");
  });
});
