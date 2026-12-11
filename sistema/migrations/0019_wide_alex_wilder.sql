CREATE TABLE "triagem" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"atendimento_id" uuid,
	"medida_em" timestamp with time zone NOT NULL,
	"peso_kg" numeric(6, 2),
	"altura_cm" numeric(5, 1),
	"temperatura_c" numeric(4, 1),
	"pa_sistolica" integer,
	"pa_diastolica" integer,
	"frequencia_cardiaca" integer,
	"frequencia_respiratoria" integer,
	"saturacao_o2" integer,
	"glicemia" integer,
	"perimetro_cefalico_cm" numeric(4, 1),
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "triagem" ADD CONSTRAINT "triagem_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "triagem" ADD CONSTRAINT "triagem_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "triagem" ADD CONSTRAINT "triagem_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "triagem" ADD CONSTRAINT "triagem_atendimento_id_atendimento_id_fk" FOREIGN KEY ("atendimento_id") REFERENCES "public"."atendimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "triagem_cidadao" ON "triagem" USING btree ("cidadao_id","medida_em");