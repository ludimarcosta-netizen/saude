ALTER TABLE "gestacao" ADD COLUMN "antecedentes" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "fatores_risco" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "local_parto" text;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "intercorrencias_parto" text[] DEFAULT '{}'::text[] NOT NULL;