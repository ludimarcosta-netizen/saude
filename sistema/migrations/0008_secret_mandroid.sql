CREATE TABLE "exame_lab" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"solicitante_id" uuid NOT NULL,
	"procedimento" text NOT NULL,
	"nome_exame" text NOT NULL,
	"status" text DEFAULT 'SOLICITADO' NOT NULL,
	"coletado_em" timestamp with time zone,
	"resultado" text,
	"unidade" text,
	"referencia" text,
	"resultado_por_id" uuid,
	"resultado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "exame_lab" ADD CONSTRAINT "exame_lab_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD CONSTRAINT "exame_lab_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD CONSTRAINT "exame_lab_solicitante_id_usuario_id_fk" FOREIGN KEY ("solicitante_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD CONSTRAINT "exame_lab_resultado_por_id_usuario_id_fk" FOREIGN KEY ("resultado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exame_lab_cidadao" ON "exame_lab" USING btree ("cidadao_id","criado_em");--> statement-breakpoint
CREATE INDEX "exame_lab_status" ON "exame_lab" USING btree ("estabelecimento_id","status");