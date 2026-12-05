CREATE TYPE "public"."usage_action" AS ENUM('test_send', 'ai_call', 'admin_login');--> statement-breakpoint
CREATE TYPE "public"."email_status" AS ENUM('imported_unverified', 'published', 'guessed', 'domain_ok', 'verified', 'invalid', 'company_inbox', 'not_found');--> statement-breakpoint
CREATE TYPE "public"."mx_status" AS ENUM('ok', 'no_mx', 'check_failed');--> statement-breakpoint
CREATE TYPE "public"."fact_source" AS ENUM('cv', 'answer', 'manual');--> statement-breakpoint
CREATE TYPE "public"."fact_type" AS ENUM('education', 'company', 'skill', 'project', 'interest', 'role', 'city', 'sector');--> statement-breakpoint
CREATE TYPE "public"."draft_generator" AS ENUM('ai', 'template', 'manual');--> statement-breakpoint
CREATE TYPE "public"."outreach_stage" AS ENUM('drafted', 'test_sent', 'contacted', 'replied', 'meeting', 'closed');--> statement-breakpoint
CREATE TABLE "usage_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action" "usage_action" NOT NULL,
	"hashed_client_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"website" text,
	"domain" text,
	"city" text,
	"sector" text,
	"tech_stack" text,
	"one_line_product" text,
	"why_chosen" text,
	"source_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"email" text NOT NULL,
	"status" "email_status" DEFAULT 'imported_unverified' NOT NULL,
	"source" text,
	"evidence_url" text,
	"mx_status" "mx_status",
	"checked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"name" text NOT NULL,
	"role" text,
	"background" text,
	"experience" text,
	"education" text,
	"source_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profile_facts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"type" "fact_type" NOT NULL,
	"value" text NOT NULL,
	"source" "fact_source" NOT NULL,
	"confirmed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"target_role" text,
	"preferred_cities" text[] DEFAULT '{}' NOT NULL,
	"preferred_sectors" text[] DEFAULT '{}' NOT NULL,
	"interests_summary" text,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"campaign_type" text DEFAULT 'startup-internship' NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"facts_used" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"generator" "draft_generator" NOT NULL,
	"edited" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outreach" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"campaign_type" text DEFAULT 'startup-internship' NOT NULL,
	"current_stage" "outreach_stage" DEFAULT 'drafted' NOT NULL,
	"notes" text,
	"follow_up_date" date,
	"last_draft_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outreach_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"outreach_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"from_stage" "outreach_stage",
	"to_stage" "outreach_stage",
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contact_emails" ADD CONSTRAINT "contact_emails_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people" ADD CONSTRAINT "people_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_facts" ADD CONSTRAINT "profile_facts_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_facts" ADD CONSTRAINT "profile_facts_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drafts" ADD CONSTRAINT "drafts_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drafts" ADD CONSTRAINT "drafts_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach" ADD CONSTRAINT "outreach_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach" ADD CONSTRAINT "outreach_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach" ADD CONSTRAINT "outreach_last_draft_ws_person_fk" FOREIGN KEY ("last_draft_id","workspace_id","person_id") REFERENCES "public"."drafts"("id","workspace_id","person_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_events" ADD CONSTRAINT "outreach_events_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outreach_events" ADD CONSTRAINT "outreach_events_outreach_id_outreach_id_fk" FOREIGN KEY ("outreach_id") REFERENCES "public"."outreach"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "usage_events_action_key_created_idx" ON "usage_events" USING btree ("action","hashed_client_key","created_at");--> statement-breakpoint
CREATE INDEX "usage_events_action_created_idx" ON "usage_events" USING btree ("action","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "companies_domain_uidx" ON "companies" USING btree ("domain");--> statement-breakpoint
CREATE INDEX "companies_city_idx" ON "companies" USING btree ("city");--> statement-breakpoint
CREATE INDEX "companies_sector_idx" ON "companies" USING btree ("sector");--> statement-breakpoint
CREATE INDEX "companies_lower_name_idx" ON "companies" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "contact_emails_email_uidx" ON "contact_emails" USING btree ("email");--> statement-breakpoint
CREATE INDEX "contact_emails_person_idx" ON "contact_emails" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "contact_emails_status_idx" ON "contact_emails" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "people_company_lower_name_uidx" ON "people" USING btree ("company_id",lower("name"));--> statement-breakpoint
CREATE INDEX "people_company_idx" ON "people" USING btree ("company_id");--> statement-breakpoint
CREATE INDEX "profile_facts_ws_profile_idx" ON "profile_facts" USING btree ("workspace_id","profile_id");--> statement-breakpoint
CREATE INDEX "profile_facts_ws_confirmed_idx" ON "profile_facts" USING btree ("workspace_id","confirmed");--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_workspace_uidx" ON "profiles" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "drafts_ws_person_idx" ON "drafts" USING btree ("workspace_id","person_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "drafts_id_ws_person_uidx" ON "drafts" USING btree ("id","workspace_id","person_id");--> statement-breakpoint
CREATE UNIQUE INDEX "outreach_ws_person_campaign_uidx" ON "outreach" USING btree ("workspace_id","person_id","campaign_type");--> statement-breakpoint
CREATE INDEX "outreach_ws_stage_followup_idx" ON "outreach" USING btree ("workspace_id","current_stage","follow_up_date");--> statement-breakpoint
CREATE INDEX "outreach_events_ws_outreach_idx" ON "outreach_events" USING btree ("workspace_id","outreach_id","created_at");