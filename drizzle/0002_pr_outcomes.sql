ALTER TABLE "runs" ADD COLUMN "merged" boolean;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "merged_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "review_conclusion" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "autofix_rounds" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "lines_changed" integer;