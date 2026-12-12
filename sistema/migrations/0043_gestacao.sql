CREATE TABLE "gestacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"dum" date NOT NULL,
	"dpp" date NOT NULL,
	"risco" text DEFAULT 'HABITUAL' NOT NULL,
	"status" text DEFAULT 'ATIVA' NOT NULL,
	"gestacoes_previas" integer DEFAULT 0 NOT NULL,
	"partos_vaginais" integer DEFAULT 0 NOT NULL,
	"cesareas" integer DEFAULT 0 NOT NULL,
	"abortos" integer DEFAULT 0 NOT NULL,
	"desfecho" text,
	"desfecho_em" date,
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "gestacao" ADD CONSTRAINT "gestacao_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gestacao" ADD CONSTRAINT "gestacao_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "gestacao_ativa_cidadao" ON "gestacao" USING btree ("cidadao_id") WHERE status = 'ATIVA';--> statement-breakpoint
CREATE INDEX "gestacao_unidade" ON "gestacao" USING btree ("estabelecimento_id","status");