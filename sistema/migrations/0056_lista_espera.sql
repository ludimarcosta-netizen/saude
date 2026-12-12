CREATE TABLE "lista_espera" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"protocolo" integer GENERATED ALWAYS AS IDENTITY (sequence name "lista_espera_protocolo_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"registrado_por_id" uuid NOT NULL,
	"tipo" text DEFAULT 'ENC' NOT NULL,
	"situacao" text DEFAULT 'ESP' NOT NULL,
	"gravidade" integer DEFAULT 1 NOT NULL,
	"cbo" text,
	"cbo_nome" text,
	"profissional_destino" text,
	"procedimento" text,
	"cid10" text,
	"data_provavel" date,
	"motivo_referencia" text,
	"justificativa" text,
	"sintomas" text,
	"resultados_provas" text,
	"observacao" text,
	"motivo_encerramento" text,
	"justificativa_encerramento" text,
	"encerrado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "lista_espera" ADD CONSTRAINT "lista_espera_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lista_espera" ADD CONSTRAINT "lista_espera_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lista_espera" ADD CONSTRAINT "lista_espera_registrado_por_id_usuario_id_fk" FOREIGN KEY ("registrado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lista_espera_fila" ON "lista_espera" USING btree ("estabelecimento_id","situacao","cbo","gravidade","criado_em");