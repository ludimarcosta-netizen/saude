CREATE TABLE "atestado" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"atendimento_id" uuid,
	"tipo" text NOT NULL,
	"dias" integer,
	"data_inicial" date NOT NULL,
	"data_final" date,
	"hora_inicial" text,
	"hora_final" text,
	"cid" text,
	"mostrar_cid" boolean DEFAULT false NOT NULL,
	"apto" boolean,
	"acompanhante" text,
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "atestado" ADD CONSTRAINT "atestado_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atestado" ADD CONSTRAINT "atestado_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atestado" ADD CONSTRAINT "atestado_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atestado" ADD CONSTRAINT "atestado_atendimento_id_atendimento_id_fk" FOREIGN KEY ("atendimento_id") REFERENCES "public"."atendimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "atestado_cidadao" ON "atestado" USING btree ("cidadao_id","criado_em");--> statement-breakpoint
CREATE INDEX "atestado_unidade" ON "atestado" USING btree ("estabelecimento_id","criado_em");