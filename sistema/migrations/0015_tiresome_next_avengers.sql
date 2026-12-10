CREATE TABLE "cirurgia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"sala_id" uuid NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"internacao_id" uuid,
	"cirurgiao_id" uuid NOT NULL,
	"procedimento" text NOT NULL,
	"cid10" text NOT NULL,
	"anestesia" text NOT NULL,
	"inicio_previsto" timestamp with time zone NOT NULL,
	"duracao_min" integer NOT NULL,
	"status" text DEFAULT 'AGENDADA' NOT NULL,
	"checklist_entrada" boolean DEFAULT false NOT NULL,
	"checklist_pausa" boolean DEFAULT false NOT NULL,
	"checklist_saida" boolean DEFAULT false NOT NULL,
	"iniciada_em" timestamp with time zone,
	"concluida_em" timestamp with time zone,
	"motivo_cancelamento" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sala_cirurgica" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"codigo" text NOT NULL,
	"nome" text NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "uti_escore" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"internacao_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"valor" integer NOT NULL,
	"registrado_por_id" uuid NOT NULL,
	"registrado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "leito" ADD COLUMN "tipo" text DEFAULT 'ENFERMARIA' NOT NULL;--> statement-breakpoint
ALTER TABLE "cirurgia" ADD CONSTRAINT "cirurgia_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cirurgia" ADD CONSTRAINT "cirurgia_sala_id_sala_cirurgica_id_fk" FOREIGN KEY ("sala_id") REFERENCES "public"."sala_cirurgica"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cirurgia" ADD CONSTRAINT "cirurgia_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cirurgia" ADD CONSTRAINT "cirurgia_internacao_id_internacao_id_fk" FOREIGN KEY ("internacao_id") REFERENCES "public"."internacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cirurgia" ADD CONSTRAINT "cirurgia_cirurgiao_id_usuario_id_fk" FOREIGN KEY ("cirurgiao_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sala_cirurgica" ADD CONSTRAINT "sala_cirurgica_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uti_escore" ADD CONSTRAINT "uti_escore_internacao_id_internacao_id_fk" FOREIGN KEY ("internacao_id") REFERENCES "public"."internacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uti_escore" ADD CONSTRAINT "uti_escore_registrado_por_id_usuario_id_fk" FOREIGN KEY ("registrado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cirurgia_sala_inicio" ON "cirurgia" USING btree ("sala_id","inicio_previsto");--> statement-breakpoint
CREATE INDEX "cirurgia_cidadao" ON "cirurgia" USING btree ("cidadao_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sala_estab_codigo" ON "sala_cirurgica" USING btree ("estabelecimento_id","codigo");--> statement-breakpoint
CREATE INDEX "uti_escore_internacao" ON "uti_escore" USING btree ("internacao_id","registrado_em");