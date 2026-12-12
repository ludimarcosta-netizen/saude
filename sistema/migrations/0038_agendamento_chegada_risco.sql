DROP INDEX "agendamento_horario_ativo";--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "chegou_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "risco" text;--> statement-breakpoint
CREATE UNIQUE INDEX "agendamento_horario_ativo" ON "agendamento" USING btree ("horario_id") WHERE "agendamento"."status" in ('AGENDADO','CHEGOU','CONSULTADO','FALTOU');