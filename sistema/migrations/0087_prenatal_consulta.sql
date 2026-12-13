CREATE TABLE "gestacao_consulta" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gestacao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"data" date NOT NULL,
	"edema" integer,
	"altura_uterina_cm" numeric(4, 1),
	"bcf" integer,
	"movimento_fetal" boolean,
	"vacina_em_dia" boolean,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "gravidez_planejada" boolean;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "tipo_gravidez" text;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "nascidos_vivos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "nascidos_mortos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "vivem" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "rn_maior_4500" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "mortos_primeira_semana" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "mortos_apos_primeira_semana" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "partos_domiciliares" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gestacao" ADD COLUMN "desfecho_menos_um_ano" boolean;--> statement-breakpoint
ALTER TABLE "gestacao_consulta" ADD CONSTRAINT "gestacao_consulta_gestacao_id_gestacao_id_fk" FOREIGN KEY ("gestacao_id") REFERENCES "public"."gestacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gestacao_consulta" ADD CONSTRAINT "gestacao_consulta_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gestacao_consulta" ADD CONSTRAINT "gestacao_consulta_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gestacao_consulta_gestacao" ON "gestacao_consulta" USING btree ("gestacao_id","data");