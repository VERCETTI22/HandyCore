import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/order/route";
import { overrideDatabase, type Db } from "@/lib/server/db";

/** Which outside services the order reached. */
let calls: string[];

beforeEach(() => {
  calls = [];
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("POSTGRES_URL", "");
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "test");
  vi.stubEnv("TELEGRAM_CHAT_ID", "1");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (url: string | URL | Request) => {
    calls.push(new URL(url instanceof Request ? url.url : url).hostname);
    return Response.json({ ok: true, id: "1" });
  });
});
afterEach(() => {
  overrideDatabase(undefined);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

let ip = 0;
const order = () =>
  POST(
    new Request("http://localhost/api/order", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": `203.0.113.${++ip}` },
      body: JSON.stringify({
        mode: "custom",
        description: "Fix a shelf",
        contactName: "Example Client",
        phone: "6135550100",
        email: "client@example.com",
        address: "1 Example St, Ottawa",
      }),
    }),
  );

test("without a database the order still goes to email and Telegram", async () => {
  const response = await order();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true, delivered: true });
  expect(calls.sort()).toEqual(["api.resend.com", "api.telegram.org"]);
});

test("a database outage does not stop email and Telegram", async () => {
  const down = () => {
    throw new Error("down");
  };
  overrideDatabase({ transaction: down, insert: down } as unknown as Db);
  expect((await order()).status).toBe(200);
  expect(calls.sort()).toEqual(["api.resend.com", "api.telegram.org"]);
});

test("an order nobody received is never reported as sent", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
  expect((await order()).status).toBe(502);
});
