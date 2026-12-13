CREATE TABLE "laudo_apac" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"atendimento_id" uuid,
	"procedimento_principal" text NOT NULL,
	"quantidade_principal" integer DEFAULT 1 NOT NULL,
	"secundarios" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cid_principal" text,
	"cid_secundario" text,
	"cid_causa" text,
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "laudo_apac" ADD CONSTRAINT "laudo_apac_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laudo_apac" ADD CONSTRAINT "laudo_apac_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laudo_apac" ADD CONSTRAINT "laudo_apac_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laudo_apac" ADD CONSTRAINT "laudo_apac_atendimento_id_atendimento_id_fk" FOREIGN KEY ("atendimento_id") REFERENCES "public"."atendimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "laudo_apac_cidadao" ON "laudo_apac" USING btree ("cidadao_id","criado_em");