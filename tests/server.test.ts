import { eq, sql } from "drizzle-orm";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import * as analytics from "@/lib/server/analytics";
import * as auth from "@/lib/server/auth";
import { overrideDatabase, type Db } from "@/lib/server/db";
import { poolConfig } from "@/lib/server/db-config";
import * as invoicing from "@/lib/server/invoices";
import * as orderStore from "@/lib/server/orders";
import { withinRateLimit } from "@/lib/server/rate-limit";
import { admins, adminTokens, orders, pageViews, sessions, visitSalts } from "@/lib/server/schema";
import { getSettings, saveSettings } from "@/lib/server/settings";
import { SUPABASE_CA } from "@/lib/server/supabase-ca";
import { startDatabase } from "./database";

let db: Db;
beforeAll(async () => {
  db = await startDatabase();
});
beforeEach(async () => {
  await db.execute(sql`truncate handycore.admins, handycore.orders, handycore.invoices,
    handycore.settings, handycore.page_views, handycore.site_actions, handycore.visit_salts, handycore.rate_limits cascade`);
  vi.unstubAllEnvs();
});

const newOrder = {
  title: "Bed frame",
  category: "Furniture Assembly",
  quantity: "1 bed",
  timing: "Basic",
  estimateCents: 8000,
  description: "",
  contactName: "Example Client",
  phone: "(613) 555-0100",
  email: "client@example.com",
  address: "1 Example St, Ottawa",
  preferredTime: "",
};
const addAdmin = async (email = "admin@example.com") =>
  (await db.insert(admins).values({ email, name: "A" }).returning())[0];

/* ---- access ---- */
test("only the configured address can become the first owner", async () => {
  vi.stubEnv("ADMIN_OWNER_EMAIL", "Owner@Example.com");
  expect(await auth.adminForLink("stranger@example.com")).toBeNull();
  expect((await auth.adminForLink(" owner@example.com "))?.email).toBe("owner@example.com");
  vi.stubEnv("ADMIN_OWNER_EMAIL", "second@example.com");
  expect(await auth.adminForLink("second@example.com")).toBeNull();
});

test("without ADMIN_OWNER_EMAIL nobody gets in", async () => {
  vi.stubEnv("ADMIN_OWNER_EMAIL", "");
  expect(await auth.adminForLink("")).toBeNull();
  expect(await db.select().from(admins)).toHaveLength(0);
});

test("a link works once and signs other devices out", async () => {
  const { id } = await addAdmin();
  const oldSession = await auth.createSession(id);
  const token = await auth.createAccessToken(id);
  expect(await auth.redeemAccessToken(token, "correct horse")).toBe(id);
  expect(await auth.redeemAccessToken(token, "another one")).toBeNull();
  expect(await auth.findSession(oldSession)).toBeNull();
  expect(await auth.checkCredentials("ADMIN@example.com", "correct horse")).toBe(id);
  expect(await auth.checkCredentials("admin@example.com", "another one")).toBeNull();
  expect(await auth.checkCredentials("nobody@example.com", "correct horse")).toBeNull();
});

test("a new link cancels the previous one, and links expire", async () => {
  const { id } = await addAdmin();
  const first = await auth.createAccessToken(id);
  const second = await auth.createAccessToken(id);
  expect(await auth.findAccessToken(first)).toBeNull();
  expect(await auth.findAccessToken(second)).not.toBeNull();
  await db.update(adminTokens).set({ expiresAt: sql`now() - interval '1 second'` });
  expect(await auth.redeemAccessToken(second, "correct horse")).toBeNull();
});

test("expired sessions and disabled admins lose access", async () => {
  const { id } = await addAdmin();
  const token = await auth.createSession(id);
  expect((await auth.findSession(token))?.id).toBe(id);
  await db.update(admins).set({ disabledAt: new Date() }).where(eq(admins.id, id));
  expect(await auth.findSession(token)).toBeNull();
  await db.update(admins).set({ disabledAt: null });
  await db.update(sessions).set({ expiresAt: sql`now() - interval '1 second'` });
  expect(await auth.findSession(token)).toBeNull();
});

test("neither sessions nor links are stored in readable form", async () => {
  const { id } = await addAdmin();
  const session = await auth.createSession(id);
  const link = await auth.createAccessToken(id);
  expect((await db.select().from(sessions))[0].tokenHash).not.toBe(session);
  expect((await db.select().from(adminTokens))[0].tokenHash).not.toBe(link);
});

test("rate limit counts per key and resets after its window", async () => {
  const hits = [];
  for (let i = 0; i < 4; i++) hits.push(await withinRateLimit("k", 3, 60));
  expect(hits).toEqual([true, true, true, false]);
  expect(await withinRateLimit("other", 3, 60)).toBe(true);
  await db.execute(sql`update handycore.rate_limits set resets_at = now() - interval '1 second'`);
  expect(await withinRateLimit("k", 3, 60)).toBe(true);
});

/* ---- orders ---- */
test("saves an order with its photos and moves it through the statuses", async () => {
  const admin = await addAdmin();
  const photo = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
  const photos = [{ mime: "image/jpeg", content: photo.toString("base64") }];
  expect(await orderStore.saveOrder(newOrder, photos)).toBe("sent");
  const { id } = (await orderStore.listOrders("active", "", 1)).rows[0];
  const saved = await orderStore.getOrder(id);
  expect(saved?.status).toBe("new");
  expect((await orderStore.getOrderPhoto(saved!.photos[0].id))?.bytes.equals(photo)).toBe(true);

  await orderStore.changeOrderStatus(id, "completed", admin.id);
  await orderStore.changeOrderStatus(id, "completed", admin.id); // double click
  let now = await orderStore.getOrder(id);
  expect(now?.closedAt).not.toBeNull();
  expect(now?.events).toHaveLength(2);

  await orderStore.changeOrderStatus(id, "cancelled", admin.id, "moved");
  expect(await orderStore.countOrders()).toEqual({ new: 0, active: 0, completed: 0, cancelled: 1 });
  await orderStore.changeOrderStatus(id, "in_progress", admin.id);
  now = await orderStore.getOrder(id);
  expect([now?.closedAt, now?.cancelReason]).toEqual([null, ""]);
});

test("search finds by phone digits and treats % literally", async () => {
  await orderStore.saveOrder(newOrder, []);
  const find = async (q: string) => (await orderStore.listOrders("active", q, 1)).total;
  expect(await find("613555")).toBe(1);
  expect(await find("example cl")).toBe(1);
  expect(await find("%")).toBe(0);
  expect(await find("nobody")).toBe(0);
});

test("a missing or broken database is reported, not thrown", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    overrideDatabase({ transaction: () => Promise.reject(new Error("down")) } as unknown as Db);
    expect(await orderStore.saveOrder(newOrder, [])).toBe("failed");
    overrideDatabase(undefined);
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("POSTGRES_URL", "");
    expect(await orderStore.saveOrder(newOrder, [])).toBe("skipped");
  } finally {
    overrideDatabase(db);
    log.mockRestore();
  }
});

/* ---- invoices ---- */
const draft = {
  orderId: null,
  clientName: "Example Client",
  clientEmail: "",
  clientPhone: "",
  clientAddress: "",
  issueDate: "2026-12-01",
  dueDate: "2026-12-15",
  items: [{ description: "Work", quantityHundredths: 100, unitPriceCents: 10000 }],
  chargeTax: true,
  note: "",
};
const register = async () => {
  const s = await getSettings();
  await saveSettings({ ...s, business: { ...s.business, hstNumber: "000000000RT0001" } });
};

test("charges HST only once a GST/HST number is set", async () => {
  const before = await invoicing.getInvoice(await invoicing.createInvoice(draft));
  expect([before?.taxCents, before?.totalCents]).toEqual([0, 10000]);
  await register();
  const after = await invoicing.getInvoice(await invoicing.createInvoice(draft));
  expect([after?.taxCents, after?.totalCents]).toEqual([1300, 11300]);
});

test("issuing numbers invoices in order and freezes them", async () => {
  await register();
  const a = await invoicing.createInvoice(draft);
  const b = await invoicing.createInvoice(draft);
  expect(await invoicing.issueInvoice(b)).toBe(true);
  expect(await invoicing.issueInvoice(a)).toBe(true);
  expect(await invoicing.issueInvoice(a)).toBe(false);
  expect((await invoicing.getInvoice(b))?.number).toBe("INV-0001");
  expect((await invoicing.getInvoice(a))?.number).toBe("INV-0002");

  const s = await getSettings();
  await saveSettings({ ...s, business: { ...s.business, name: "Renamed" } });
  expect((await invoicing.getInvoice(a))?.business?.name).toBe("HandyCore");
  expect(await invoicing.updateDraft(a, { ...draft, clientName: "Changed" })).toBe(false);
  await invoicing.deleteDraft(a);
  expect(await invoicing.getInvoice(a)).not.toBeNull();
});

test("the first issue works before any settings were saved", async () => {
  const id = await invoicing.createInvoice(draft);
  expect(await invoicing.issueInvoice(id)).toBe(true);
  expect((await getSettings()).nextInvoiceNumber).toBe(2);
});

test("allows only sensible status changes", async () => {
  const id = await invoicing.createInvoice(draft);
  expect(await invoicing.setInvoiceStatus(id, "paid")).toBe(false);
  await invoicing.issueInvoice(id);
  expect((await invoicing.unpaidTotal()).cents).toBe(10000);
  expect(await invoicing.setInvoiceStatus(id, "paid")).toBe(true);
  expect(await invoicing.setInvoiceStatus(id, "void")).toBe(false);
  expect(await invoicing.setInvoiceStatus(id, "issued")).toBe(true);
  expect(await invoicing.setInvoiceStatus(id, "void")).toBe(true);
  expect(await invoicing.setInvoiceStatus(id, "issued")).toBe(false);
});

test("deleting an order keeps its invoice", async () => {
  await orderStore.saveOrder(newOrder, []);
  const [{ id }] = await db.select().from(orders);
  const invoice = await invoicing.createInvoice({ ...draft, orderId: id });
  await orderStore.deleteOrder(id);
  expect((await invoicing.getInvoice(invoice))?.orderId).toBeNull();
});

/* ---- analytics ---- */
const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile/15E148 Safari/604.1";

test("counts a visitor once a day and compares periods", async () => {
  const visit = { path: "/", source: "google.com", userAgent: phone, ip: "203.0.113.5" };
  await analytics.recordVisit(visit);
  await analytics.recordVisit({ ...visit, path: "/privacy", source: null });
  await analytics.recordVisit({ ...visit, ip: "203.0.113.6", source: "" });
  await db.insert(pageViews).values({
    path: "/",
    source: "",
    device: "desktop",
    visitor: "old",
    createdAt: sql`now() - interval '8 days'`,
  });
  const a = await analytics.getAnalytics(7);
  expect(a.current).toEqual({ views: 3, visitors: 2, calls: 0, orders: 0 });
  expect(a.previous).toEqual({ views: 1, visitors: 1, calls: 0, orders: 0 });
  expect(a.series).toHaveLength(7);
  expect(a.series.at(-1)).toMatchObject({ views: 3, visitors: 2 });
  const none = { calls: 0, forms: 0, orders: 0 };
  expect(a.channels).toEqual([
    { source: "", visitors: 1, ...none },
    { source: "google.com", visitors: 1, ...none },
  ]);
  expect(a.devices).toEqual([{ label: "mobile", visitors: 2 }]);
});

test("shows calls, form openings and orders next to the source that brought them", async () => {
  const ad = { source: "google-ads / tv", userAgent: phone, ip: "203.0.113.5" };
  await analytics.recordVisit({ path: "/", ...ad });
  await analytics.recordAction({ action: "call", ...ad });
  await analytics.recordAction({ action: "call", ...ad }); // a second tap is the same person
  await analytics.recordAction({ action: "form", ...ad });
  await orderStore.saveOrder({ ...newOrder, source: ad.source }, []);
  await orderStore.saveOrder(newOrder, []); // from before sources were saved
  const { channels, current } = await analytics.getAnalytics(7);
  expect(current).toEqual({ views: 1, visitors: 1, calls: 1, orders: 2 });
  expect(channels).toEqual([
    { source: "google-ads / tv", visitors: 1, calls: 1, forms: 1, orders: 1 },
    { source: null, visitors: 0, calls: 0, forms: 0, orders: 1 },
  ]);
});

test("drops yesterday's salt and never stores the address", async () => {
  await db.insert(visitSalts).values({ day: "2020-01-01", salt: "old" });
  await analytics.recordVisit({ path: "/", source: "", userAgent: phone, ip: "203.0.113.5" });
  expect(await db.select().from(visitSalts)).toHaveLength(1);
  expect(JSON.stringify(await db.select().from(pageViews))).not.toContain("203.0.113.5");
});

test("recognises sources, devices and robots", () => {
  const own = "www.handycore.co";
  expect(analytics.sourceOf("", "https://www.google.com/search?q=x", own)).toBe("google.com");
  expect(analytics.sourceOf("Flyer", "https://google.com", own)).toBe("flyer");
  expect(analytics.sourceOf("<b>", "", own)).toBe("");
  expect(analytics.sourceOf("google-ads", "", own, "TV")).toBe("google-ads / tv");
  expect(analytics.sourceOf("kijiji", "", own, "<b>")).toBe("kijiji");
  expect(analytics.sourceOf("", "https://handycore.co/privacy", own)).toBeNull();
  expect(analytics.deviceOf(phone)).toBe("mobile");
  expect(analytics.deviceOf("Mozilla/5.0 (Windows NT 10.0) Chrome/130")).toBe("desktop");
  expect(analytics.isBot("Googlebot/2.1")).toBe(true);
  expect(analytics.isBot(phone)).toBe(false);
});

/* ---- connection ---- */
test("a provider certificate replaces sslmode and keeps verification on", () => {
  const config = poolConfig({
    NODE_ENV: "test",
    DATABASE_URL: "postgres://u:p@db.example.com/x?sslmode=require",
    DATABASE_CA_CERT: "line1\\nline2",
  })!;
  expect(config.connectionString).not.toContain("sslmode");
  expect(config.ssl).toEqual({ ca: "line1\nline2" });
  const supabase = poolConfig({
    NODE_ENV: "test",
    POSTGRES_URL: "postgres://u:p@aws-1-ca-central-1.pooler.supabase.com:6543/postgres?sslmode=require",
  })!;
  expect(supabase.ssl).toEqual({ ca: SUPABASE_CA });
  expect(poolConfig({ NODE_ENV: "test" })).toBeNull();
});
