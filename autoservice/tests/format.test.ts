import { describe, expect, it } from "vitest";
import {
  formatPhoneUz,
  formatPrice,
  formatPriceFrom,
  formatSum,
  isValidUzPhone,
  phoneDigits,
  phoneHref,
  splitPlate,
  typo,
} from "@/lib/format";

const nb = (s: string) => s.replace(/ /g, " ");

describe("sum formatting", () => {
  it("groups thousands with non-breaking spaces", () => {
    expect(nb(formatSum(350000))).toBe("350 000 сум");
    expect(nb(formatSum(6500000))).toBe("6 500 000 сум");
    expect(nb(formatSum(900))).toBe("900 сум");
    expect(formatSum(1000)).toContain(" ");
  });
  it("formats from-prices and ranges", () => {
    expect(nb(formatPriceFrom(120000))).toBe("от 120 000 сум");
    expect(nb(formatPriceFrom(100000, null, false))).toBe("100 000 сум");
    expect(nb(formatPrice(300000, 500000))).toBe("300 000–500 000 сум");
  });
});

describe("Uzbek phones", () => {
  it("formats national numbers", () => {
    expect(formatPhoneUz("901234567")).toBe("+998 90 123-45-67");
    expect(formatPhoneUz("+998 (71) 200 45 45")).toBe("+998 71 200-45-45");
    expect(formatPhoneUz("99890")).toBe("+998 90");
    expect(formatPhoneUz("")).toBe("");
  });
  it("validates operator codes and length", () => {
    expect(isValidUzPhone("+998 90 123-45-67")).toBe(true);
    expect(isValidUzPhone("+998 33 123-45-67")).toBe(true);
    expect(isValidUzPhone("+998 12 123-45-67")).toBe(false);
    expect(isValidUzPhone("+998 90 123-45")).toBe(false);
  });
  it("builds tel links and strips extra digits", () => {
    expect(phoneHref("+998 71 200-45-45")).toBe("tel:+998712004545");
    expect(phoneDigits("+998 90 123 45 67 89")).toBe("901234567");
    // full number pasted after the auto-filled prefix
    expect(formatPhoneUz("+998 +998 93 555-12-34")).toBe("+998 93 555-12-34");
    expect(formatPhoneUz("+998 99 812-34-56")).toBe("+998 99 812-34-56");
    expect(formatPhoneUz("+998 99 8")).toBe("+998 99 8");
  });
});

describe("plates and typography", () => {
  it("splits Uzbek plates", () => {
    expect(splitPlate("01A777AA")).toEqual({ region: "01", rest: "A 777 AA" });
    expect(splitPlate("10 123 ABC")).toEqual({ region: "10", rest: "123 ABC" });
  });
  it("binds short prepositions", () => {
    expect(typo("Ремонт авто в Ташкенте")).toBe("Ремонт авто в Ташкенте");
  });
});
