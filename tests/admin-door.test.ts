import { NextRequest } from "next/server";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import { DOOR_COOKIE, doorPass, entryLink } from "@/lib/server/admin-door";
import { createAccessToken, createSession, SESSION_COOKIE } from "@/lib/server/auth";
import { overrideDatabase, type Db } from "@/lib/server/db";
import { admins } from "@/lib/server/schema";
import { proxy } from "@/proxy";
import { startDatabase } from "./database";

const KEY = "example-entry-key-1";
let db: Db;
let adminId: string;
beforeAll(async () => {
  db = await startDatabase();
  const values = { email: "admin@example.com", name: "A" };
  adminId = (await db.insert(admins).values(values).returning())[0].id;
});
beforeEach(() => {
  overrideDatabase(db);
  vi.unstubAllEnvs();
  vi.stubEnv("ADMIN_ENTRY_KEY", KEY);
});

const visit = (path: string, cookies: Record<string, string> = {}) => {
  const cookie = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ");
  return proxy(new NextRequest(`https://site.example${path}`, { headers: { cookie } }));
};
const outcome = async (...args: Parameters<typeof visit>) => {
  const { headers } = await visit(...args);
  if (headers.get("x-middleware-rewrite")?.endsWith("/page-not-found")) return "hidden";
  return headers.get("x-middleware-next") ? "open" : headers.get("location");
};

test("strangers see no admin panel, even with a session cookie", async () => {
  const session = { [SESSION_COOKIE]: await createSession(adminId) };
  for (const path of ["/admin", "/admin/login", "/admin/access", "/admin/orders/1", "/%61dmin/login", "/Admin"]) {
    expect(await outcome(path)).toBe("hidden");
    expect(await outcome(path, { [DOOR_COOKIE]: "guess" })).toBe("hidden");
    expect(await outcome(path, session)).toBe("hidden");
  }
  expect(await outcome("/admin/enter/wrong-key")).toBe("hidden");
  expect(await outcome("/admin/enter/")).toBe("hidden");
});

test("the public site stays open", async () => {
  for (const path of ["/privacy", "/robots.txt", "/administration"]) {
    expect(await outcome(path)).toBe("open");
  }
});

test("the personal link opens the door and a new key closes it", async () => {
  expect(entryLink()).toMatch(new RegExp(`/admin/enter/${KEY}$`));
  const response = await visit(`/admin/enter/${KEY}`);
  expect(response.headers.get("location")).toBe("https://site.example/admin/login");
  const pass = response.cookies.get(DOOR_COOKIE);
  expect(pass).toMatchObject({ httpOnly: true, value: doorPass() });
  expect(pass!.value).not.toContain(KEY);
  expect(await outcome("/admin/login", { [DOOR_COOKIE]: pass!.value })).toBe("open");
  vi.stubEnv("ADMIN_ENTRY_KEY", "example-entry-key-2");
  expect(await outcome("/admin/login", { [DOOR_COOKIE]: pass!.value })).toBe("hidden");
});

test("without a strong key nobody gets through", async () => {
  for (const key of ["", "short", "has spaces in the key"]) {
    vi.stubEnv("ADMIN_ENTRY_KEY", key);
    expect(await outcome(`/admin/enter/${encodeURIComponent(key)}`)).toBe("hidden");
    expect(await outcome("/admin/login", { [DOOR_COOKIE]: "" })).toBe("hidden");
    expect(entryLink()).toBeNull();
  }
});

test("a live link from the email works without the door, and only there", async () => {
  const token = await createAccessToken(adminId);
  expect(await outcome(`/admin/set-password?token=${token}`)).toBe("open");
  expect(await outcome(`/admin/login?token=${token}`)).toBe("hidden");
  expect(await outcome("/admin/set-password?token=guess")).toBe("hidden");
  expect(await outcome("/admin/set-password")).toBe("hidden");
});
