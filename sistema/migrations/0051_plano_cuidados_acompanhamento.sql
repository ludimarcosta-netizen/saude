CREATE TABLE "acompanhamento_programa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"programa" text NOT NULL,
	"inicio_em" date NOT NULL,
	"fim_em" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "plano_cuidados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"tipo" text,
	"letramento_funcional" text,
	"adesao_terapeutica" text,
	"capacidade_autocuidado" text,
	"estagio_motivacional" text,
	"suporte_familiar" text,
	"suporte_social" text,
	"problemas_equipe" text,
	"problemas_paciente" text,
	"consideracoes" text,
	"inicio_em" date NOT NULL,
	"fim_em" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "acompanhamento_programa" ADD CONSTRAINT "acompanhamento_programa_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acompanhamento_programa" ADD CONSTRAINT "acompanhamento_programa_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acompanhamento_programa" ADD CONSTRAINT "acompanhamento_programa_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plano_cuidados" ADD CONSTRAINT "plano_cuidados_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plano_cuidados" ADD CONSTRAINT "plano_cuidados_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plano_cuidados" ADD CONSTRAINT "plano_cuidados_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "acomp_programa_cidadao" ON "acompanhamento_programa" USING btree ("cidadao_id","programa");--> statement-breakpoint
CREATE UNIQUE INDEX "acomp_programa_aberto" ON "acompanhamento_programa" USING btree ("cidadao_id","programa") WHERE fim_em is null and excluido_em is null;--> statement-breakpoint
CREATE INDEX "plano_cuidados_cidadao" ON "plano_cuidados" USING btree ("cidadao_id","inicio_em");