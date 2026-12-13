ALTER TABLE "vacinacao" ADD COLUMN "turno" integer;--> statement-breakpoint
ALTER TABLE "vacinacao" ADD COLUMN "dose_repetida" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "vacinacao" ADD COLUMN "cid10_indicacao" text;