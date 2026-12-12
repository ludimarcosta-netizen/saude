CREATE TABLE "fila_internacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"registrado_por_id" uuid NOT NULL,
	"observacao" text,
	"em_observacao" boolean DEFAULT false NOT NULL,
	"situacao" text DEFAULT 'AGUARDANDO' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "fila_internacao" ADD CONSTRAINT "fila_internacao_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fila_internacao" ADD CONSTRAINT "fila_internacao_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fila_internacao" ADD CONSTRAINT "fila_internacao_registrado_por_id_usuario_id_fk" FOREIGN KEY ("registrado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fila_internacao_unidade" ON "fila_internacao" USING btree ("estabelecimento_id","situacao","criado_em");