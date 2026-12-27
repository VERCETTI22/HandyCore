CREATE SCHEMA "handycore";
--> statement-breakpoint
CREATE TABLE "handycore"."admin_tokens" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"admin_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."admin_tokens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "handycore"."admins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" text DEFAULT 'admin' NOT NULL,
	"password_hash" text,
	"disabled_at" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."admins" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "handycore"."invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"order_id" uuid,
	"client_name" text NOT NULL,
	"client_email" text DEFAULT '' NOT NULL,
	"client_phone" text DEFAULT '' NOT NULL,
	"client_address" text DEFAULT '' NOT NULL,
	"issue_date" date NOT NULL,
	"due_date" date NOT NULL,
	"items" jsonb NOT NULL,
	"charge_tax" boolean NOT NULL,
	"tax_rate_bp" integer NOT NULL,
	"subtotal_cents" integer NOT NULL,
	"tax_cents" integer NOT NULL,
	"total_cents" integer NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"business" jsonb,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."invoices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "handycore"."order_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"admin_id" uuid,
	"from_status" text,
	"to_status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."order_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "handycore"."order_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"mime" text NOT NULL,
	"bytes" "bytea" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."order_photos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "handycore"."orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "handycore"."orders_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1001 CACHE 1),
	"status" text DEFAULT 'new' NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"quantity" text,
	"timing" text,
	"estimate_cents" integer,
	"description" text DEFAULT '' NOT NULL,
	"contact_name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text NOT NULL,
	"address" text NOT NULL,
	"lat" double precision,
	"lng" double precision,
	"preferred_time" text DEFAULT '' NOT NULL,
	"admin_notes" text DEFAULT '' NOT NULL,
	"cancel_reason" text DEFAULT '' NOT NULL,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "handycore"."page_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"path" text NOT NULL,
	"source" text,
	"device" text NOT NULL,
	"visitor" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."page_views" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "handycore"."rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"hits" integer NOT NULL,
	"resets_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."rate_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "handycore"."sessions" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"admin_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "handycore"."settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"business" jsonb NOT NULL,
	"tax_rate_bp" integer NOT NULL,
	"due_days" integer NOT NULL,
	"default_note" text DEFAULT '' NOT NULL,
	"invoice_prefix" text NOT NULL,
	"next_invoice_number" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "handycore"."visit_salts" (
	"day" date PRIMARY KEY NOT NULL,
	"salt" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."visit_salts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "handycore"."admin_tokens" ADD CONSTRAINT "admin_tokens_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "handycore"."admins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handycore"."invoices" ADD CONSTRAINT "invoices_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "handycore"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handycore"."order_events" ADD CONSTRAINT "order_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "handycore"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handycore"."order_events" ADD CONSTRAINT "order_events_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "handycore"."admins"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handycore"."order_photos" ADD CONSTRAINT "order_photos_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "handycore"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handycore"."sessions" ADD CONSTRAINT "sessions_admin_id_admins_id_fk" FOREIGN KEY ("admin_id") REFERENCES "handycore"."admins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_tokens_admin_idx" ON "handycore"."admin_tokens" USING btree ("admin_id");--> statement-breakpoint
CREATE UNIQUE INDEX "admins_email_key" ON "handycore"."admins" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "admins_single_owner" ON "handycore"."admins" USING btree ("role") WHERE "handycore"."admins"."role" = 'owner';--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_number_key" ON "handycore"."invoices" USING btree ("number");--> statement-breakpoint
CREATE INDEX "invoices_status_idx" ON "handycore"."invoices" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "invoices_order_idx" ON "handycore"."invoices" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_events_order_idx" ON "handycore"."order_events" USING btree ("order_id","created_at");--> statement-breakpoint
CREATE INDEX "order_photos_order_idx" ON "handycore"."order_photos" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_number_key" ON "handycore"."orders" USING btree ("number");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "handycore"."orders" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "page_views_created_idx" ON "handycore"."page_views" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "sessions_admin_idx" ON "handycore"."sessions" USING btree ("admin_id");