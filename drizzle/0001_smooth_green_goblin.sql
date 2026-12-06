ALTER TABLE "profiles" ADD COLUMN "sender_name" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "sender_name_confirmed" boolean DEFAULT false NOT NULL;