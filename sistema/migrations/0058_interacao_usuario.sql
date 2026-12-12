CREATE TABLE "interacao_usuario" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"protocolo" text NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"registrado_por_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"observacao" text NOT NULL,
	"lista_espera_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "interacao_usuario" ADD CONSTRAINT "interacao_usuario_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interacao_usuario" ADD CONSTRAINT "interacao_usuario_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interacao_usuario" ADD CONSTRAINT "interacao_usuario_registrado_por_id_usuario_id_fk" FOREIGN KEY ("registrado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interacao_usuario" ADD CONSTRAINT "interacao_usuario_lista_espera_id_lista_espera_id_fk" FOREIGN KEY ("lista_espera_id") REFERENCES "public"."lista_espera"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "interacao_usuario_cidadao" ON "interacao_usuario" USING btree ("cidadao_id","criado_em");--> statement-breakpoint
CREATE UNIQUE INDEX "interacao_usuario_protocolo" ON "interacao_usuario" USING btree ("protocolo");