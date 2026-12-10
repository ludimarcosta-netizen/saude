CREATE TABLE "notificacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"notificador_id" uuid NOT NULL,
	"cid10" text NOT NULL,
	"prazo" text NOT NULL,
	"classificacao" text DEFAULT 'SUSPEITO' NOT NULL,
	"data_sintomas" date NOT NULL,
	"data_notificacao" date NOT NULL,
	"observacao" text DEFAULT '' NOT NULL,
	"encerrada_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "notificacao" ADD CONSTRAINT "notificacao_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacao" ADD CONSTRAINT "notificacao_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacao" ADD CONSTRAINT "notificacao_notificador_id_usuario_id_fk" FOREIGN KEY ("notificador_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notificacao_data" ON "notificacao" USING btree ("data_notificacao");--> statement-breakpoint
CREATE UNIQUE INDEX "notificacao_duplicada" ON "notificacao" USING btree ("cidadao_id","cid10","data_notificacao") WHERE excluido_em is null;