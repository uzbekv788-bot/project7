import { describe, expect, it } from "vitest";
import { cn } from "@/lib/cn";

describe("cn", () => {
  it("joins truthy class names", () => {
    expect(cn("a", false, null, "b", { c: true, d: false })).toBe("a b c");
  });
});
