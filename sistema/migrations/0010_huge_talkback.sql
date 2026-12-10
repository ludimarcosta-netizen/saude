CREATE TABLE "encaminhamento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"origem_id" uuid NOT NULL,
	"solicitante_id" uuid NOT NULL,
	"especialidade" text NOT NULL,
	"procedimento" text,
	"cid10" text NOT NULL,
	"risco" text NOT NULL,
	"justificativa" text NOT NULL,
	"status" text DEFAULT 'PENDENTE' NOT NULL,
	"destino" text,
	"data_agendada" date,
	"motivo_cancelamento" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "encaminhamento" ADD CONSTRAINT "encaminhamento_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encaminhamento" ADD CONSTRAINT "encaminhamento_origem_id_estabelecimento_id_fk" FOREIGN KEY ("origem_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encaminhamento" ADD CONSTRAINT "encaminhamento_solicitante_id_usuario_id_fk" FOREIGN KEY ("solicitante_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "encaminhamento_fila" ON "encaminhamento" USING btree ("status","risco","criado_em");--> statement-breakpoint
CREATE INDEX "encaminhamento_cidadao" ON "encaminhamento" USING btree ("cidadao_id");