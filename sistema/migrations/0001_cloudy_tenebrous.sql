CREATE TABLE "agenda_horario" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"inicio" timestamp with time zone NOT NULL,
	"duracao_min" integer NOT NULL,
	"atividade" text DEFAULT 'CONSULTA' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "agendamento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"horario_id" uuid NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"status" text DEFAULT 'AGENDADO' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "agenda_horario" ADD CONSTRAINT "agenda_horario_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agenda_horario" ADD CONSTRAINT "agenda_horario_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agendamento" ADD CONSTRAINT "agendamento_horario_id_agenda_horario_id_fk" FOREIGN KEY ("horario_id") REFERENCES "public"."agenda_horario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agendamento" ADD CONSTRAINT "agendamento_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "horario_unico" ON "agenda_horario" USING btree ("profissional_id","inicio");--> statement-breakpoint
CREATE INDEX "horario_estab_inicio" ON "agenda_horario" USING btree ("estabelecimento_id","inicio");--> statement-breakpoint
CREATE UNIQUE INDEX "agendamento_horario_ativo" ON "agendamento" USING btree ("horario_id") WHERE "agendamento"."status" in ('AGENDADO','CONSULTADO','FALTOU');--> statement-breakpoint
CREATE INDEX "agendamento_cidadao" ON "agendamento" USING btree ("cidadao_id");