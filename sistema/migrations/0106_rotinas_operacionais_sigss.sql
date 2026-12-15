CREATE TABLE "grade_semanal_agenda" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"dia_semana" integer NOT NULL,
	"hora_inicio" text NOT NULL,
	"hora_fim" text NOT NULL,
	"duracao_min" integer DEFAULT 20 NOT NULL,
	"atividade" text DEFAULT 'CONSULTA' NOT NULL,
	"especializada" boolean DEFAULT false NOT NULL,
	"odonto" boolean DEFAULT false NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "odonto_anamnese" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"queixa_principal" text,
	"historia_doenca" text,
	"alergias" text,
	"uso_medicamentos" text,
	"sangramento_gengival" boolean DEFAULT false NOT NULL,
	"sensibilidade" boolean DEFAULT false NOT NULL,
	"habitos" text,
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "orientacao_atendimento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"atendimento_id" uuid,
	"texto" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "presenca_profissional" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"local" text,
	"entrou_em" timestamp with time zone DEFAULT now() NOT NULL,
	"ultimo_acesso_em" timestamp with time zone DEFAULT now() NOT NULL,
	"saiu_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "problema_evolucao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"problema_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "visa_visita_foto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visita_id" uuid NOT NULL,
	"enviado_por_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"descricao" text,
	"extensao" text NOT NULL,
	"tamanho" integer NOT NULL,
	"sha256" text NOT NULL,
	"caminho" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "agenda_horario" ADD COLUMN "odonto" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "em_observacao" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "alta_observacao_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD COLUMN "tipo" text DEFAULT 'LABORATORIAL' NOT NULL;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD COLUMN "data_prevista" date;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD COLUMN "hora_prevista" text;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD COLUMN "prestador_destino" text;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD COLUMN "laudo_texto" text;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD COLUMN "avaliado_por_id" uuid;--> statement-breakpoint
ALTER TABLE "exame_lab" ADD COLUMN "avaliado_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "receita_id" uuid;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "duracao_dias" integer;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "proxima_retirada_em" date;--> statement-breakpoint
ALTER TABLE "grade_semanal_agenda" ADD CONSTRAINT "grade_semanal_agenda_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grade_semanal_agenda" ADD CONSTRAINT "grade_semanal_agenda_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odonto_anamnese" ADD CONSTRAINT "odonto_anamnese_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odonto_anamnese" ADD CONSTRAINT "odonto_anamnese_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "odonto_anamnese" ADD CONSTRAINT "odonto_anamnese_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientacao_atendimento" ADD CONSTRAINT "orientacao_atendimento_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientacao_atendimento" ADD CONSTRAINT "orientacao_atendimento_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientacao_atendimento" ADD CONSTRAINT "orientacao_atendimento_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orientacao_atendimento" ADD CONSTRAINT "orientacao_atendimento_atendimento_id_atendimento_id_fk" FOREIGN KEY ("atendimento_id") REFERENCES "public"."atendimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presenca_profissional" ADD CONSTRAINT "presenca_profissional_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presenca_profissional" ADD CONSTRAINT "presenca_profissional_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problema_evolucao" ADD CONSTRAINT "problema_evolucao_problema_id_problema_id_fk" FOREIGN KEY ("problema_id") REFERENCES "public"."problema"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problema_evolucao" ADD CONSTRAINT "problema_evolucao_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visa_visita_foto" ADD CONSTRAINT "visa_visita_foto_visita_id_visa_visita_id_fk" FOREIGN KEY ("visita_id") REFERENCES "public"."visa_visita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visa_visita_foto" ADD CONSTRAINT "visa_visita_foto_enviado_por_id_usuario_id_fk" FOREIGN KEY ("enviado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "grade_semanal_estab_prof" ON "grade_semanal_agenda" USING btree ("estabelecimento_id","profissional_id","dia_semana");--> statement-breakpoint
CREATE INDEX "odonto_anamnese_cidadao" ON "odonto_anamnese" USING btree ("cidadao_id","criado_em");--> statement-breakpoint
CREATE INDEX "orientacao_cidadao" ON "orientacao_atendimento" USING btree ("cidadao_id","criado_em");--> statement-breakpoint
CREATE INDEX "presenca_estab_ativa" ON "presenca_profissional" USING btree ("estabelecimento_id","saiu_em","ultimo_acesso_em");--> statement-breakpoint
CREATE INDEX "presenca_usuario_ativa" ON "presenca_profissional" USING btree ("usuario_id","saiu_em");--> statement-breakpoint
CREATE INDEX "problema_evolucao_prob" ON "problema_evolucao" USING btree ("problema_id","criado_em");--> statement-breakpoint
CREATE INDEX "visa_visita_foto_visita" ON "visa_visita_foto" USING btree ("visita_id","criado_em");--> statement-breakpoint
ALTER TABLE "exame_lab" ADD CONSTRAINT "exame_lab_avaliado_por_id_usuario_id_fk" FOREIGN KEY ("avaliado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD CONSTRAINT "movimentacao_estoque_receita_id_receita_id_fk" FOREIGN KEY ("receita_id") REFERENCES "public"."receita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mov_estoque_receita_idx" ON "movimentacao_estoque" USING btree ("receita_id");