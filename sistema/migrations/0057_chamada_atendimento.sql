CREATE TABLE "chamada_atendimento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"chamado_por_id" uuid NOT NULL,
	"local" text NOT NULL,
	"chamado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chamada_atendimento" ADD CONSTRAINT "chamada_atendimento_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chamada_atendimento" ADD CONSTRAINT "chamada_atendimento_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chamada_atendimento" ADD CONSTRAINT "chamada_atendimento_chamado_por_id_usuario_id_fk" FOREIGN KEY ("chamado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chamada_atendimento_unidade" ON "chamada_atendimento" USING btree ("estabelecimento_id","chamado_em");