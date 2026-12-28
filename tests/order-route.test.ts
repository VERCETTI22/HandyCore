import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/order/route";
import { overrideDatabase, type Db } from "@/lib/server/db";
import { orders } from "@/lib/server/schema";
import { startDatabase } from "./database";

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
const order = (extra = {}) =>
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
        ...extra,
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

test("saves what brought the customer, and accepts an order without it", async () => {
  const db = await startDatabase();
  const arrival = { utm: "google-ads", campaign: "tv", referrer: "https://www.google.com/" };
  for (const extra of [{ arrival }, { arrival: "junk" }, {}]) {
    expect((await order(extra)).status).toBe(200);
  }
  const saved = await db.select({ source: orders.source }).from(orders).orderBy(orders.number);
  expect(saved.map((o) => o.source)).toEqual(["google-ads / tv", null, null]);
});

test("an instant estimate becomes one order priced from the catalogue", async () => {
  const db = await startDatabase();
  const items = [
    { categorySlug: "tv-mounting", taskTitle: 'Large TV (56" and up)', quantity: 1 },
    { categorySlug: "furniture-assembly", taskTitle: "Shelving / bookcase", quantity: 3, price: 1 },
  ];
  expect((await order({ mode: "estimate", items, package: "express" })).status).toBe(200);
  const [saved] = await db.select().from(orders);
  expect(saved).toMatchObject({
    title: 'Large TV (56" and up) + Shelving / bookcase',
    category: "Instant estimate",
    quantity: "1 TV, 3 units",
    estimateCents: 44_400, // (130 + 3 × 75) with the express 25%, rounded per job
  });
  for (const bad of [[], "junk", [{ ...items[0], taskTitle: "Free house" }], Array(9).fill(items[0])]) {
    expect((await order({ mode: "estimate", items: bad })).status).toBe(400);
  }
});

test("a single catalogue job is still accepted the way it was", async () => {
  const db = await startDatabase();
  const job = { mode: "catalog", categorySlug: "door-repair", taskTitle: "Hinge repair or replacement", quantity: 2 };
  expect((await order(job)).status).toBe(200);
  const [saved] = await db.select().from(orders);
  expect(saved).toMatchObject({
    title: "Hinge repair or replacement",
    category: "Door Repair",
    quantity: "2 doors",
    estimateCents: 16_000,
  });
});
