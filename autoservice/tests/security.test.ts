import { createHmac } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { checkPassword, createAdminToken, safeEqual, verifyAdminToken } from "@/lib/auth";
import { escapeHtml, feedbackMessage, verifyInitData } from "@/lib/telegram";

beforeAll(() => {
  process.env.ADMIN_SECRET = "test-secret-0123456789abcdef";
  process.env.ADMIN_PASSWORD = "s3cret";
});

describe("admin token", () => {
  it("accepts its own token and rejects tampering and expiry", async () => {
    const { token } = await createAdminToken();
    expect(await verifyAdminToken(token)).toBe(true);
    const [exp, sig] = token.split(".");
    expect(await verifyAdminToken(`${Number(exp) + 1000}.${sig}`)).toBe(false);
    expect(await verifyAdminToken(`${exp}.${"0".repeat(64)}`)).toBe(false);
    expect(await verifyAdminToken(token, Date.now() + 8 * 24 * 3600 * 1000)).toBe(false);
    expect(await verifyAdminToken(undefined)).toBe(false);
  });
  it("checks the password in constant time", () => {
    expect(checkPassword("s3cret")).toBe(true);
    expect(checkPassword("s3creT")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

function signInitData(params: Record<string, string>, token: string): string {
  const sp = new URLSearchParams(params);
  const check = [...sp.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  sp.set("hash", createHmac("sha256", secret).update(check).digest("hex"));
  return sp.toString();
}

describe("Telegram initData", () => {
  const token = "123456:TEST-token";
  const now = Date.now();
  const base = {
    auth_date: String(Math.floor(now / 1000) - 60),
    query_id: "AAE",
    user: JSON.stringify({ id: 42, first_name: "Азиз", username: "aziz_k" }),
  };

  it("accepts a correctly signed payload", () => {
    const res = verifyInitData(signInitData(base, token), token, 86400, now);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.user?.username).toBe("aziz_k");
  });
  it("rejects a wrong token, edited data and old payloads", () => {
    const signed = signInitData(base, token);
    expect(verifyInitData(signed, "999:other", 86400, now).ok).toBe(false);
    expect(verifyInitData(signed.replace("aziz_k", "hacker"), token, 86400, now).ok).toBe(false);
    const old = signInitData({ ...base, auth_date: String(Math.floor(now / 1000) - 90000) }, token);
    expect(verifyInitData(old, token, 86400, now).ok).toBe(false);
    expect(verifyInitData("", token).ok).toBe(false);
  });
});

describe("feedback message", () => {
  it("escapes HTML and formats phone and plate", () => {
    const text = feedbackMessage({
      id: 7,
      name: "<b>Азиз</b>",
      phone: "901234567",
      plate: "01A777AA",
      channel: "web",
    });
    expect(text).toContain("Новая заявка №7");
    expect(text).toContain("&lt;b&gt;Азиз&lt;/b&gt;");
    expect(text).toContain("+998 90 123-45-67");
    expect(text).toContain("01 A 777 AA");
    expect(text).toContain("Услуга: Диагностика");
    expect(escapeHtml("a & b")).toBe("a &amp; b");
  });
});
