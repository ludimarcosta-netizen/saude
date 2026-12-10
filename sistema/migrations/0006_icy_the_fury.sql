CREATE TABLE "internacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"leito_id" uuid NOT NULL,
	"medico_id" uuid NOT NULL,
	"carater" text NOT NULL,
	"procedimento_solicitado" text,
	"cid_principal" text NOT NULL,
	"admitido_em" timestamp with time zone DEFAULT now() NOT NULL,
	"alta_em" timestamp with time zone,
	"motivo_alta" text,
	"status" text DEFAULT 'INTERNADO' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "leito" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"setor" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "internacao" ADD CONSTRAINT "internacao_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "internacao" ADD CONSTRAINT "internacao_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "internacao" ADD CONSTRAINT "internacao_leito_id_leito_id_fk" FOREIGN KEY ("leito_id") REFERENCES "public"."leito"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "internacao" ADD CONSTRAINT "internacao_medico_id_usuario_id_fk" FOREIGN KEY ("medico_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leito" ADD CONSTRAINT "leito_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "internacao_cidadao" ON "internacao" USING btree ("cidadao_id","admitido_em");--> statement-breakpoint
CREATE UNIQUE INDEX "internacao_leito_ativo" ON "internacao" USING btree ("leito_id") WHERE status = 'INTERNADO';--> statement-breakpoint
CREATE UNIQUE INDEX "internacao_cidadao_ativa" ON "internacao" USING btree ("cidadao_id") WHERE status = 'INTERNADO';--> statement-breakpoint
CREATE UNIQUE INDEX "leito_codigo_unico" ON "leito" USING btree ("estabelecimento_id","codigo");