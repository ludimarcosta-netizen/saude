CREATE TABLE "chegada_triagem" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"registrado_por_id" uuid NOT NULL,
	"chegou_em" timestamp with time zone DEFAULT now() NOT NULL,
	"acompanhante" text,
	"faltante" boolean DEFAULT false NOT NULL,
	"saiu_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "chegada_triagem" ADD CONSTRAINT "chegada_triagem_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chegada_triagem" ADD CONSTRAINT "chegada_triagem_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chegada_triagem" ADD CONSTRAINT "chegada_triagem_registrado_por_id_usuario_id_fk" FOREIGN KEY ("registrado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chegada_triagem_unidade" ON "chegada_triagem" USING btree ("estabelecimento_id","chegou_em");