import { describe, expect, it } from "vitest";
import { cn } from "@/lib/cn";

describe("cn", () => {
  it("joins truthy class names", () => {
    expect(cn("a", false, null, "b", { c: true, d: false })).toBe("a b c");
  });

  it("lets a later utility override a conflicting default", () => {
    expect(cn("w-full h-9", "w-40")).toBe("h-9 w-40");
  });

  it("keeps custom font sizes apart from text colours", () => {
    expect(cn("text-2xs text-muted")).toBe("text-2xs text-muted");
    expect(cn("text-md text-fg", "text-sm")).toBe("text-fg text-sm");
    expect(cn("shadow-pop", "shadow-sm")).toBe("shadow-sm");
  });
});
