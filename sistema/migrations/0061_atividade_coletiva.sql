CREATE TABLE "atividade_coletiva" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"registrado_por_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"profissionais_apoio" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"data" date NOT NULL,
	"competencia" text NOT NULL,
	"procedimento" text NOT NULL,
	"cbo" text,
	"quantidade" integer NOT NULL,
	"faixa_idade" text,
	"agravos" text[] DEFAULT '{}'::text[] NOT NULL,
	"observacao" text,
	"pse" jsonb,
	"legado_chave" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "atividade_coletiva_participante" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"atividade_id" uuid NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"peso_kg" numeric(6, 2),
	"altura_cm" numeric(5, 1),
	"avaliacao_alterada" boolean DEFAULT false NOT NULL,
	"cessou_fumo" boolean DEFAULT false NOT NULL,
	"abandonou_grupo" boolean DEFAULT false NOT NULL,
	"sessao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "atividade_coletiva" ADD CONSTRAINT "atividade_coletiva_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atividade_coletiva" ADD CONSTRAINT "atividade_coletiva_registrado_por_id_usuario_id_fk" FOREIGN KEY ("registrado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atividade_coletiva" ADD CONSTRAINT "atividade_coletiva_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atividade_coletiva_participante" ADD CONSTRAINT "atividade_coletiva_participante_atividade_id_atividade_coletiva_id_fk" FOREIGN KEY ("atividade_id") REFERENCES "public"."atividade_coletiva"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atividade_coletiva_participante" ADD CONSTRAINT "atividade_coletiva_participante_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "atividade_coletiva_unidade" ON "atividade_coletiva" USING btree ("estabelecimento_id","data");--> statement-breakpoint
CREATE UNIQUE INDEX "atividade_coletiva_legado" ON "atividade_coletiva" USING btree ("legado_chave");--> statement-breakpoint
CREATE UNIQUE INDEX "atividade_participante_unico" ON "atividade_coletiva_participante" USING btree ("atividade_id","cidadao_id") WHERE "atividade_coletiva_participante"."excluido_em" is null;--> statement-breakpoint
CREATE INDEX "atividade_participante_cidadao" ON "atividade_coletiva_participante" USING btree ("cidadao_id");