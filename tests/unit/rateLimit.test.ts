import { beforeEach, describe, expect, it } from "vitest";
import { rateLimit, resetRateLimit } from "@/lib/rateLimit";

describe("rateLimit", () => {
  beforeEach(resetRateLimit);
  it("allows up to the limit within the window", () => {
    for (let i = 0; i < 3; i++) expect(rateLimit("ip", 3, 1000, 0)).toBe(true);
    expect(rateLimit("ip", 3, 1000, 10)).toBe(false);
  });
  it("frees up after the window", () => {
    for (let i = 0; i < 3; i++) rateLimit("ip", 3, 1000, 0);
    expect(rateLimit("ip", 3, 1000, 1500)).toBe(true);
  });
  it("tracks keys separately", () => {
    rateLimit("a", 1, 1000, 0);
    expect(rateLimit("b", 1, 1000, 0)).toBe(true);
  });
});
