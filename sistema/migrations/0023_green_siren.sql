CREATE TABLE "medicacao_atendimento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"prescritor_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"atendimento_id" uuid,
	"prescrita_em" timestamp with time zone NOT NULL,
	"medicamento" text NOT NULL,
	"posologia" text NOT NULL,
	"via" text,
	"status" text DEFAULT 'ATIVA' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "medicacao_dose" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"medicacao_id" uuid NOT NULL,
	"administrada_em" timestamp with time zone NOT NULL,
	"administrada_por_id" uuid
);
--> statement-breakpoint
CREATE TABLE "registro_enfermagem" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"autor_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"atendimento_id" uuid,
	"registrado_em" timestamp with time zone NOT NULL,
	"texto" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "medicacao_atendimento" ADD CONSTRAINT "medicacao_atendimento_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicacao_atendimento" ADD CONSTRAINT "medicacao_atendimento_prescritor_id_usuario_id_fk" FOREIGN KEY ("prescritor_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicacao_atendimento" ADD CONSTRAINT "medicacao_atendimento_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicacao_atendimento" ADD CONSTRAINT "medicacao_atendimento_atendimento_id_atendimento_id_fk" FOREIGN KEY ("atendimento_id") REFERENCES "public"."atendimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicacao_dose" ADD CONSTRAINT "medicacao_dose_medicacao_id_medicacao_atendimento_id_fk" FOREIGN KEY ("medicacao_id") REFERENCES "public"."medicacao_atendimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicacao_dose" ADD CONSTRAINT "medicacao_dose_administrada_por_id_usuario_id_fk" FOREIGN KEY ("administrada_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registro_enfermagem" ADD CONSTRAINT "registro_enfermagem_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registro_enfermagem" ADD CONSTRAINT "registro_enfermagem_autor_id_usuario_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registro_enfermagem" ADD CONSTRAINT "registro_enfermagem_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registro_enfermagem" ADD CONSTRAINT "registro_enfermagem_atendimento_id_atendimento_id_fk" FOREIGN KEY ("atendimento_id") REFERENCES "public"."atendimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "medicacao_atend_cidadao" ON "medicacao_atendimento" USING btree ("cidadao_id","prescrita_em");--> statement-breakpoint
CREATE INDEX "medicacao_dose_medicacao" ON "medicacao_dose" USING btree ("medicacao_id","administrada_em");--> statement-breakpoint
CREATE INDEX "registro_enf_cidadao" ON "registro_enfermagem" USING btree ("cidadao_id","registrado_em");