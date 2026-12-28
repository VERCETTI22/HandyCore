import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { InvoiceItem } from "@/lib/admin/invoice-math";
import type { SiteAction } from "@/lib/track";

/**
 * Everything lives in its own Postgres schema instead of `public`. Hosted
 * providers such as Supabase expose `public` over an auto-generated REST API;
 * a private schema plus row-level security (enabled, with no policies) keeps
 * customer data reachable only through this app's own database role.
 */
export const hc = pgSchema("handycore");

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
  fromDriver: (value) => Buffer.from(value),
});

const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();

/* ---- Admins & access ---------------------------------------------- */
export type AdminRole = "owner" | "admin";

export const admins = hc
  .table(
    "admins",
    {
      id: id(),
      email: text("email").notNull(),
      name: text("name").notNull(),
      role: text("role").$type<AdminRole>().notNull().default("admin"),
      /** null until the person has followed their link and chosen a password */
      passwordHash: text("password_hash"),
      disabledAt: at("disabled_at"),
      lastLoginAt: at("last_login_at"),
      createdAt: createdAt(),
    },
    (t) => [
      uniqueIndex("admins_email_key").on(t.email),
      // at most one owner, enforced by the database rather than by a check
      uniqueIndex("admins_single_owner").on(t.role).where(sql`${t.role} = 'owner'`),
    ],
  )
  .enableRLS();

/** Only hashes are stored, so a leaked database does not leak live sessions. */
export const sessions = hc
  .table(
    "sessions",
    {
      tokenHash: text("token_hash").primaryKey(),
      adminId: uuid("admin_id")
        .notNull()
        .references(() => admins.id, { onDelete: "cascade" }),
      expiresAt: at("expires_at").notNull(),
      createdAt: createdAt(),
    },
    (t) => [index("sessions_admin_idx").on(t.adminId)],
  )
  .enableRLS();

/** One-time links: first sign-in, invitation and password reset. */
export const adminTokens = hc
  .table(
    "admin_tokens",
    {
      tokenHash: text("token_hash").primaryKey(),
      adminId: uuid("admin_id")
        .notNull()
        .references(() => admins.id, { onDelete: "cascade" }),
      expiresAt: at("expires_at").notNull(),
      createdAt: createdAt(),
    },
    (t) => [index("admin_tokens_admin_idx").on(t.adminId)],
  )
  .enableRLS();

export const rateLimits = hc
  .table("rate_limits", {
    key: text("key").primaryKey(),
    hits: integer("hits").notNull(),
    resetsAt: at("resets_at").notNull(),
  })
  .enableRLS();

/* ---- Orders ------------------------------------------------------- */
export type OrderStatus = "new" | "in_progress" | "completed" | "cancelled";

export const orders = hc
  .table(
    "orders",
    {
      id: id(),
      number: integer("number").notNull().generatedAlwaysAsIdentity({ startWith: 1001 }),
      status: text("status").$type<OrderStatus>().notNull().default("new"),
      title: text("title").notNull(),
      category: text("category").notNull(),
      quantity: text("quantity"),
      timing: text("timing"),
      estimateCents: integer("estimate_cents"),
      description: text("description").notNull().default(""),
      contactName: text("contact_name").notNull(),
      phone: text("phone").notNull(),
      email: text("email").notNull(),
      address: text("address").notNull(),
      lat: doublePrecision("lat"),
      lng: doublePrecision("lng"),
      preferredTime: text("preferred_time").notNull().default(""),
      adminNotes: text("admin_notes").notNull().default(""),
      cancelReason: text("cancel_reason").notNull().default(""),
      /** same values as page_views.source; null when it is not known */
      source: text("source"),
      closedAt: at("closed_at"),
      createdAt: createdAt(),
    },
    (t) => [
      uniqueIndex("orders_number_key").on(t.number),
      index("orders_status_idx").on(t.status, t.createdAt),
    ],
  )
  .enableRLS();

export const orderPhotos = hc
  .table(
    "order_photos",
    {
      id: id(),
      orderId: uuid("order_id")
        .notNull()
        .references(() => orders.id, { onDelete: "cascade" }),
      mime: text("mime").notNull(),
      bytes: bytea("bytes").notNull(),
    },
    (t) => [index("order_photos_order_idx").on(t.orderId)],
  )
  .enableRLS();

export const orderEvents = hc
  .table(
    "order_events",
    {
      id: id(),
      orderId: uuid("order_id")
        .notNull()
        .references(() => orders.id, { onDelete: "cascade" }),
      adminId: uuid("admin_id").references(() => admins.id, { onDelete: "set null" }),
      fromStatus: text("from_status").$type<OrderStatus>(),
      toStatus: text("to_status").$type<OrderStatus>().notNull(),
      createdAt: createdAt(),
    },
    (t) => [index("order_events_order_idx").on(t.orderId, t.createdAt)],
  )
  .enableRLS();

/* ---- Invoices ----------------------------------------------------- */
export type InvoiceStatus = "draft" | "issued" | "paid" | "void";

/** The seller block printed on an invoice. */
export type BusinessDetails = {
  name: string;
  address: string;
  phone: string;
  email: string;
  /** GST/HST registration number; empty while the business is not registered */
  hstNumber: string;
  paymentInstructions: string;
};

export const settings = hc
  .table("settings", {
    /** single-row table */
    id: integer("id").primaryKey().default(1),
    business: jsonb("business").$type<BusinessDetails>().notNull(),
    taxRateBp: integer("tax_rate_bp").notNull(),
    dueDays: integer("due_days").notNull(),
    defaultNote: text("default_note").notNull().default(""),
    invoicePrefix: text("invoice_prefix").notNull(),
    nextInvoiceNumber: integer("next_invoice_number").notNull(),
  })
  .enableRLS();

export const invoices = hc
  .table(
    "invoices",
    {
      id: id(),
      /** assigned when the invoice is issued, so drafts leave no gaps */
      number: text("number"),
      status: text("status").$type<InvoiceStatus>().notNull().default("draft"),
      orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
      clientName: text("client_name").notNull(),
      clientEmail: text("client_email").notNull().default(""),
      clientPhone: text("client_phone").notNull().default(""),
      clientAddress: text("client_address").notNull().default(""),
      issueDate: date("issue_date").notNull(),
      dueDate: date("due_date").notNull(),
      items: jsonb("items").$type<InvoiceItem[]>().notNull(),
      chargeTax: boolean("charge_tax").notNull(),
      taxRateBp: integer("tax_rate_bp").notNull(),
      subtotalCents: integer("subtotal_cents").notNull(),
      taxCents: integer("tax_cents").notNull(),
      totalCents: integer("total_cents").notNull(),
      note: text("note").notNull().default(""),
      /** seller details frozen at issue; later settings changes don't rewrite history */
      business: jsonb("business").$type<BusinessDetails>(),
      paidAt: at("paid_at"),
      createdAt: createdAt(),
    },
    (t) => [
      uniqueIndex("invoices_number_key").on(t.number),
      index("invoices_status_idx").on(t.status, t.createdAt),
      index("invoices_order_idx").on(t.orderId),
    ],
  )
  .enableRLS();

/* ---- Visit analytics ---------------------------------------------- */
export const pageViews = hc
  .table(
    "page_views",
    {
      id: id(),
      path: text("path").notNull(),
      source: text("source"),
      device: text("device").$type<"mobile" | "tablet" | "desktop">().notNull(),
      /** anonymous, changes every day; see analytics.ts */
      visitor: text("visitor").notNull(),
      createdAt: createdAt(),
    },
    (t) => [index("page_views_created_idx").on(t.createdAt)],
  )
  .enableRLS();

/** Taps on the phone number and openings of the order form. */
export const siteActions = hc
  .table(
    "site_actions",
    {
      id: id(),
      action: text("action").$type<SiteAction>().notNull(),
      source: text("source"),
      visitor: text("visitor").notNull(),
      createdAt: createdAt(),
    },
    (t) => [index("site_actions_created_idx").on(t.createdAt)],
  )
  .enableRLS();

/** Today's random salt. Older ones are deleted, which makes hashes irreversible. */
export const visitSalts = hc
  .table("visit_salts", {
    day: date("day").primaryKey(),
    salt: text("salt").notNull(),
  })
  .enableRLS();
