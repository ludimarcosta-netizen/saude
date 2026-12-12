ALTER TABLE "exame_lab" ADD COLUMN "material" text;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD COLUMN "entregue_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD COLUMN "motivo_cancelamento" text;