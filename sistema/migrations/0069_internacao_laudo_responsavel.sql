ALTER TABLE "internacao" ADD COLUMN "sintomas" text;--> statement-breakpoint
ALTER TABLE "internacao" ADD COLUMN "justificativa_internacao" text;--> statement-breakpoint
ALTER TABLE "internacao" ADD COLUMN "resultados_provas" text;--> statement-breakpoint
ALTER TABLE "internacao" ADD COLUMN "diagnostico_inicial" text;--> statement-breakpoint
ALTER TABLE "internacao" ADD COLUMN "responsavel_id" uuid;--> statement-breakpoint
ALTER TABLE "internacao" ADD CONSTRAINT "internacao_responsavel_id_cidadao_id_fk" FOREIGN KEY ("responsavel_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;