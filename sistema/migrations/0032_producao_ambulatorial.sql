CREATE TABLE "producao_ambulatorial" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chave" text NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"cidadao_id" uuid,
	"profissional_id" uuid,
	"cns_profissional" text,
	"cbo" text,
	"data" date NOT NULL,
	"procedimento" text NOT NULL,
	"quantidade" integer DEFAULT 1 NOT NULL,
	"cid10" text,
	"origem" text NOT NULL,
	"competencia_apresentacao" text NOT NULL,
	"lote_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "sigtap_procedimento" ADD COLUMN "financiamento" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "sigtap_procedimento" ADD COLUMN "idade_min_meses" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "sigtap_procedimento" ADD COLUMN "idade_max_meses" integer DEFAULT 9999 NOT NULL;--> statement-breakpoint
ALTER TABLE "sigtap_procedimento" ADD COLUMN "qt_maxima" integer DEFAULT 9999 NOT NULL;--> statement-breakpoint
ALTER TABLE "sigtap_procedimento" ADD COLUMN "registros" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "sigtap_procedimento" ADD COLUMN "exigencias" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "producao_ambulatorial" ADD CONSTRAINT "producao_ambulatorial_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ambulatorial" ADD CONSTRAINT "producao_ambulatorial_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ambulatorial" ADD CONSTRAINT "producao_ambulatorial_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "producao_ambulatorial_chave" ON "producao_ambulatorial" USING btree ("chave");--> statement-breakpoint
CREATE INDEX "producao_ambulatorial_competencia" ON "producao_ambulatorial" USING btree ("estabelecimento_id","competencia_apresentacao");