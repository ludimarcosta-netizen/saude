CREATE TABLE "recepcao_fila" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"nome" text NOT NULL,
	"cor" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"procedimentos" text[] DEFAULT '{}'::text[] NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "recepcao_historico" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"solicitacao_id" uuid NOT NULL,
	"descricao" text NOT NULL,
	"observacao" text,
	"usuario_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recepcao_solicitacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"fila_id" uuid NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"registrado_por_id" uuid NOT NULL,
	"procedimento" text,
	"situacao" text DEFAULT 'SOLICITADO' NOT NULL,
	"observacao" text,
	"solicitado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"agendamento_data" date,
	"agendamento_hora" text,
	"chegada_em" timestamp with time zone,
	"chamada_em" timestamp with time zone,
	"chamada_local" text,
	"saida_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "recepcao_fila" ADD CONSTRAINT "recepcao_fila_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recepcao_historico" ADD CONSTRAINT "recepcao_historico_solicitacao_id_recepcao_solicitacao_id_fk" FOREIGN KEY ("solicitacao_id") REFERENCES "public"."recepcao_solicitacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recepcao_historico" ADD CONSTRAINT "recepcao_historico_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recepcao_solicitacao" ADD CONSTRAINT "recepcao_solicitacao_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recepcao_solicitacao" ADD CONSTRAINT "recepcao_solicitacao_fila_id_recepcao_fila_id_fk" FOREIGN KEY ("fila_id") REFERENCES "public"."recepcao_fila"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recepcao_solicitacao" ADD CONSTRAINT "recepcao_solicitacao_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recepcao_solicitacao" ADD CONSTRAINT "recepcao_solicitacao_registrado_por_id_usuario_id_fk" FOREIGN KEY ("registrado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "recepcao_fila_nome" ON "recepcao_fila" USING btree ("estabelecimento_id","nome") WHERE excluido_em is null;--> statement-breakpoint
CREATE INDEX "recepcao_historico_solicitacao" ON "recepcao_historico" USING btree ("solicitacao_id","criado_em");--> statement-breakpoint
CREATE INDEX "recepcao_solicitacao_unidade" ON "recepcao_solicitacao" USING btree ("estabelecimento_id","situacao","solicitado_em");--> statement-breakpoint
CREATE INDEX "recepcao_solicitacao_cidadao" ON "recepcao_solicitacao" USING btree ("cidadao_id");