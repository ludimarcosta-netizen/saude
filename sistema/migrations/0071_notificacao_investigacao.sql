ALTER TABLE "notificacao" ADD COLUMN "investigado" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "notificacao" ADD COLUMN "data_investigacao" date;--> statement-breakpoint
ALTER TABLE "notificacao" ADD COLUMN "resultado_investigacao" text;