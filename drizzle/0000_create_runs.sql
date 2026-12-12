CREATE TABLE "runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"ticket" text NOT NULL,
	"pr_number" integer,
	"status" text NOT NULL,
	"turns" integer NOT NULL,
	"minutes" integer NOT NULL,
	"cost_usd" numeric(10, 4) NOT NULL,
	"model" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone
);
