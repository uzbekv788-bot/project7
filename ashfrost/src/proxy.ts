import { NextResponse, type NextRequest } from "next/server";

/**
 * Optional privacy gate. With SITE_PASSWORD set, every page and API route needs the password;
 * without it the site is public.
 */
const COOKIE = "ashfrost_access";
const DAYS_30 = 60 * 60 * 24 * 30;

async function sign(password: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode("ashfrost-access-v1")));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compares without stopping at the first difference. Both sides are fixed-length digests. */
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const TEXT = {
  ru: { title: "Врата закрыты", text: "Это личный сайт. Введите пароль, чтобы войти.", label: "Пароль", button: "Войти", wrong: "Пароль не подошёл. Попробуйте ещё раз." },
  en: { title: "The gate is closed", text: "This is a private site. Enter the password to come in.", label: "Password", button: "Enter", wrong: "That password didn’t work. Try again." },
};

function gate(req: NextRequest, wrong: boolean) {
  const lang = /^\s*ru\b/i.test(req.headers.get("accept-language") ?? "") ? "ru" : "en";
  const t = TEXT[lang];
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Ashfrost</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-content:center;padding:24px;color:#ece4d4;font:18px/1.5 system-ui,sans-serif;background:radial-gradient(45% 60% at 25% 60%,#a7471c55,transparent 70%),radial-gradient(45% 60% at 75% 55%,#2f7fa655,transparent 70%),#07080a}
form{display:grid;gap:14px;width:min(360px,calc(100vw - 48px))}h1{font:700 40px/1.05 Georgia,serif;margin:0}p{margin:0;color:#c9c1b3}.bad{color:#f0917f}label{font-weight:700}
input,button{font:inherit;padding:12px 14px;border-radius:0;width:100%}input{background:#0d0f12;border:1px solid #6e6352;color:inherit}button{border:0;background:linear-gradient(#e6c284,#b98742);color:#1a1106;font-weight:700;cursor:pointer}:focus-visible{outline:2px solid #a6d8ea;outline-offset:3px}
</style></head><body><form method="post" action="/enter"><h1>${t.title}</h1><p>${t.text}</p>${wrong ? `<p class="bad" role="alert">${t.wrong}</p>` : ""}<label for="p">${t.label}</label><input id="p" name="password" type="password" autocomplete="current-password" required autofocus><button>${t.button}</button></form></body></html>`;
  return new NextResponse(html, { status: 401, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

export async function proxy(req: NextRequest) {
  const password = process.env.SITE_PASSWORD?.trim();
  const { pathname } = req.nextUrl;
  if (!password) return NextResponse.next();

  const expected = await sign(password);
  if (pathname === "/enter" && req.method === "POST") {
    const typed = (await req.formData().catch(() => null))?.get("password");
    if (typeof typed !== "string" || !same(await sign(typed.trim() || " "), expected)) return gate(req, true);
    const res = NextResponse.redirect(new URL("/", req.nextUrl), { status: 303, headers: { "Cache-Control": "no-store" } });
    res.cookies.set(COOKIE, expected, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: DAYS_30 });
    return res;
  }
  if (same(req.cookies.get(COOKIE)?.value ?? "", expected)) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex");
    return res;
  }
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: { code: "bad_request", message: "Password required." } }, { status: 401 });
  return gate(req, false);
}

export const config = { matcher: ["/((?!_next/static|icon.svg).*)"] };
