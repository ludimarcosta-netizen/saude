CREATE TABLE "consumo_alimentar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"data" date NOT NULL,
	"faixa" text NOT NULL,
	"local_atendimento" integer DEFAULT 1 NOT NULL,
	"respostas" jsonb NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "consumo_alimentar" ADD CONSTRAINT "consumo_alimentar_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consumo_alimentar" ADD CONSTRAINT "consumo_alimentar_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consumo_alimentar" ADD CONSTRAINT "consumo_alimentar_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "consumo_alimentar_dia" ON "consumo_alimentar" USING btree ("cidadao_id","data") WHERE "consumo_alimentar"."excluido_em" is null;--> statement-breakpoint
CREATE INDEX "consumo_alimentar_unidade" ON "consumo_alimentar" USING btree ("estabelecimento_id","data");