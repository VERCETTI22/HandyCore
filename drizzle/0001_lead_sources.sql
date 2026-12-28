CREATE TABLE "handycore"."site_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action" text NOT NULL,
	"source" text,
	"visitor" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "handycore"."site_actions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "handycore"."orders" ADD COLUMN "source" text;--> statement-breakpoint
CREATE INDEX "site_actions_created_idx" ON "handycore"."site_actions" USING btree ("created_at");