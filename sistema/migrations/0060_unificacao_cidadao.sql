CREATE TABLE "unificacao_cidadao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"destino_id" uuid NOT NULL,
	"origem_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"feito_por_id" uuid NOT NULL,
	"motivo" text NOT NULL,
	"documentos_copiados" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"movidos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"total_movidos" integer DEFAULT 0 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"desfeito_em" timestamp with time zone,
	"desfeito_por_id" uuid
);
--> statement-breakpoint
ALTER TABLE "unificacao_cidadao" ADD CONSTRAINT "unificacao_cidadao_destino_id_cidadao_id_fk" FOREIGN KEY ("destino_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unificacao_cidadao" ADD CONSTRAINT "unificacao_cidadao_origem_id_cidadao_id_fk" FOREIGN KEY ("origem_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unificacao_cidadao" ADD CONSTRAINT "unificacao_cidadao_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unificacao_cidadao" ADD CONSTRAINT "unificacao_cidadao_feito_por_id_usuario_id_fk" FOREIGN KEY ("feito_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unificacao_cidadao" ADD CONSTRAINT "unificacao_cidadao_desfeito_por_id_usuario_id_fk" FOREIGN KEY ("desfeito_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "unificacao_destino" ON "unificacao_cidadao" USING btree ("destino_id");--> statement-breakpoint
CREATE INDEX "unificacao_origem" ON "unificacao_cidadao" USING btree ("origem_id");