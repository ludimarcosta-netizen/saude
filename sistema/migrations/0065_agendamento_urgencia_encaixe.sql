DROP INDEX "agendamento_horario_ativo";--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "urgencia" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "demanda_imediata" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "encaixe" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "observacao" text;--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "motivo_cancelamento" text;--> statement-breakpoint
CREATE UNIQUE INDEX "agendamento_horario_ativo" ON "agendamento" USING btree ("horario_id") WHERE "agendamento"."status" in ('AGENDADO','CHEGOU','CONSULTADO','FALTOU') and not "agendamento"."encaixe";