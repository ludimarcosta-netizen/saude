CREATE TABLE "prontuario_numero" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"numero" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "prontuario_numero" ADD CONSTRAINT "prontuario_numero_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prontuario_numero" ADD CONSTRAINT "prontuario_numero_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "prontuario_numero_cidadao_unidade" ON "prontuario_numero" USING btree ("cidadao_id","estabelecimento_id") WHERE "prontuario_numero"."excluido_em" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "prontuario_numero_unidade_numero" ON "prontuario_numero" USING btree ("estabelecimento_id","numero") WHERE "prontuario_numero"."excluido_em" is null;