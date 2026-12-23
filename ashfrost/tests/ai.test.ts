import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyVerdicts, generateQuestions, validateQuestions } from "@/lib/ai/generate";
import { buildVerifyPrompt } from "@/lib/ai/prompt";
import type { GenerateRequest } from "@/lib/ai/schema";
import { createRateLimiter } from "@/lib/rateLimit";

const req: GenerateRequest = { lang: "en", count: 5, difficulty: "medium", game: "gow3", kind: "mixed", avoid: [] };
const good = { game: "gow3", theme: "bosses", format: "multiple", question: "Which Olympian falls first in the assault on the mountain?", correct: "Poseidon", wrong: ["Hades", "Hermes", "Helios"], explanation: "Poseidon is the first god Kratos defeats in the third game." };
const run = (q: object, r: Partial<GenerateRequest> = {}) => validateQuestions({ questions: [{ ...good, ...q }] }, { ...req, ...r });

describe("validateQuestions", () => {
  it("accepts a sound question and keeps its answer", () => {
    const [q] = run({});
    expect(q.options).toHaveLength(4);
    expect(q.options[q.answer]).toBe("Poseidon");
  });
  it.each([
    ["duplicate options", { wrong: ["poseidon", "Hades", "Helios"] }],
    ["too few options", { wrong: ["Hades"] }],
    ["another game", { game: "gow2" }],
    ["an answer given in the question", { question: "Why is Poseidon the first Olympian to fall?" }],
    ["all of the above", { wrong: ["Hades", "Hermes", "All of the above"] }],
    ["a bad true/false answer", { format: "truefalse", correct: "Maybe", wrong: [] }],
    ["an unknown theme", { theme: "gossip" }],
  ])("rejects %s", (_, patch) => expect(run(patch)).toHaveLength(0));
  it("rejects repeats and junk", () => {
    expect(run({}, { avoid: [good.question] })).toHaveLength(0);
    expect(validateQuestions({ questions: [good, good] }, req)).toHaveLength(1);
    expect(validateQuestions(null, req)).toEqual([]);
    expect(validateQuestions({ questions: ["x", 3] }, req)).toEqual([]);
  });
  it("accepts Russian only when Russian was requested", () => {
    const ru = { question: "Кто из олимпийцев первым гибнет при штурме горы?", correct: "Посейдон", wrong: ["Аид", "Гермес", "Гелиос"], explanation: "Посейдон — первый бог, которого Кратос побеждает в третьей игре." };
    expect(run(ru, { lang: "ru" })[0]).toMatchObject({ lang: "ru" });
    expect(run(ru)).toHaveLength(0);
    expect(run({}, { lang: "ru" })).toHaveLength(0);
    expect(run({ ...ru, format: "truefalse", question: "Посейдон гибнет раньше Зевса.", correct: "Правда", wrong: ["Ложь"] }, { lang: "ru" })[0].answer).toBe(0);
    expect(run({ ...ru, explanation: "В игре God of War III первым гибнет Poseidon, бог морей." }, { lang: "ru" })).toHaveLength(0);
    expect(run({ ...ru, explanation: "В игре God of War III первым гибнет Посейдон, бог морей." }, { lang: "ru" })).toHaveLength(1);
    expect(run({ ...ru, explanation: "Согласно фактам, Посейдон гибнет первым." }, { lang: "ru" })).toHaveLength(0);
    expect(run({ ...ru, wrong: ["Аид", "Гермес", "Все перечисленные"] }, { lang: "ru" })).toHaveLength(0);
  });
  it("enforces the requested kind", () => {
    expect(run({}, { kind: "truefalse" })).toHaveLength(0);
    expect(run({}, { kind: "weapons" })).toHaveLength(0);
  });
});

describe("applyVerdicts", () => {
  const [q] = run({});
  const n = q.answer + 1;
  it("keeps only agreed, sound questions", () => {
    expect(applyVerdicts([q], { verdicts: [{ n: 1, answer: n, sound: true }] })).toHaveLength(1);
    expect(applyVerdicts([q], { verdicts: [{ n: 1, answer: n, sound: false }] })).toHaveLength(0);
    expect(applyVerdicts([q], { verdicts: [{ n: 1, answer: (n % 4) + 1, sound: true }] })).toHaveLength(0);
    expect(applyVerdicts([q], { verdicts: [] })).toHaveLength(0);
    expect(applyVerdicts([q], "nonsense")).toHaveLength(0);
  });
  it("never tells the checker which option was marked", () => {
    expect(buildVerifyPrompt([q], "facts").user).not.toMatch(/correct answer|answer:/i);
  });
});

describe("providers", () => {
  const verdict = (body: string) => ({ verdicts: [{ n: 1, answer: [...body.matchAll(/(\d)\) (\w+)/g)].findIndex((m) => m[2] === "Poseidon") + 1, sound: true }] });
  beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("calls Gemini with the key in a header, not the URL", async () => {
    vi.stubEnv("GEMINI_API_KEY", "secret-key"); vi.stubEnv("GROQ_API_KEY", "");
    const f = vi.fn(async (_url: string, init: RequestInit) => {
      const text = JSON.parse(init.body as string).contents[0].parts[0].text as string;
      const out = text.includes("Note:") ? verdict(text) : { questions: [good] };
      return Response.json({ candidates: [{ content: { parts: [{ text: "thinking", thought: true }, { text: JSON.stringify(out) }] } }] });
    });
    vi.stubGlobal("fetch", f);
    const r = await generateQuestions(req);
    expect(r.provider).toBe("gemini");
    expect(r.questions).toHaveLength(1);
    expect(f.mock.calls[0][0]).toContain("generativelanguage.googleapis.com");
    expect(f.mock.calls[0][0]).not.toContain("secret-key");
    expect((f.mock.calls[0][1].headers as Record<string, string>)["x-goog-api-key"]).toBe("secret-key");
  });
  it("retries once when Groq breaks the schema", async () => {
    vi.stubEnv("GROQ_API_KEY", "k");
    let n = 0;
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      if (n++ === 0) return new Response("Generated JSON does not match the expected schema", { status: 400 });
      const text = JSON.parse(init.body as string).messages[1].content as string;
      return Response.json({ choices: [{ message: { content: JSON.stringify(text.includes("Note:") ? verdict(text) : { questions: [good] }) } }] });
    }));
    expect((await generateQuestions({ ...req, provider: "groq" })).questions).toHaveLength(1);
    expect(n).toBe(3);
  });
  it.each([[429, "rate_limited"], [401, "bad_key"], [503, "provider_busy"], [400, "provider_error"]])("maps HTTP %i to %s without leaking provider text", async (status, code) => {
    vi.stubEnv("GROQ_API_KEY", "k");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("org_123 internal detail", { status, headers: { "retry-after": "7" } })));
    const e = await generateQuestions({ ...req, provider: "groq" }).catch((x) => x);
    expect(e.code).toBe(code);
    expect(e.message).not.toContain("org_123");
    if (status === 429) expect(e.retryAfter).toBe(7);
  });
  it("keeps written questions when only the check is rate limited", async () => {
    vi.stubEnv("GROQ_API_KEY", "k");
    let written = 0, checks = 0;
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      const text = JSON.parse(init.body as string).messages[1].content as string;
      if (!text.includes("Note:")) { written++; return Response.json({ choices: [{ message: { content: JSON.stringify({ questions: [good] }) } }] }); }
      if (checks++ === 0) return new Response("slow down", { status: 429, headers: { "retry-after": "1" } });
      return Response.json({ choices: [{ message: { content: JSON.stringify(verdict(text)) } }] });
    }));
    expect((await generateQuestions({ ...req, provider: "groq" })).questions).toHaveLength(1);
    expect([written, checks]).toEqual([1, 2]);
  });
  it("says so when no key is set", async () => {
    vi.stubEnv("GROQ_API_KEY", ""); vi.stubEnv("GEMINI_API_KEY", "");
    await expect(generateQuestions(req)).rejects.toMatchObject({ code: "not_configured" });
  });
});

it("rate limiter blocks, then recovers", () => {
  let t = 0;
  const l = createRateLimiter(2, 1000, () => t);
  expect(l("a").ok && l("a").ok).toBe(true);
  expect(l("a")).toEqual({ ok: false, retryAfter: 1 });
  expect(l("b").ok).toBe(true);
  t = 1001;
  expect(l("a").ok).toBe(true);
});

it("a Gemini key lent by Netlify does not count as the owner's", async () => {
  const { isConfigured, resolveProvider } = await import("@/lib/ai/providers");
  vi.stubEnv("GROQ_API_KEY", "own"); vi.stubEnv("GEMINI_API_KEY", "lent"); vi.stubEnv("GOOGLE_GEMINI_BASE_URL", "https://site.example/.netlify/ai");
  expect(isConfigured("gemini")).toBe(false);
  expect(resolveProvider()).toBe("groq");
  expect(() => resolveProvider("gemini")).toThrow();
  vi.stubEnv("GOOGLE_GEMINI_BASE_URL", ""); vi.stubEnv("GEMINI_API_KEY", "own");
  expect(isConfigured("gemini")).toBe(true);
  vi.unstubAllEnvs();
});
