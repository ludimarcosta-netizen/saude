CREATE TABLE "plano_odonto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"inicio" date NOT NULL,
	"fim" date,
	"situacao" text DEFAULT 'EM_ANDAMENTO' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "plano_odonto_procedimento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plano_id" uuid NOT NULL,
	"procedimento" text NOT NULL,
	"dente" integer,
	"face" text,
	"data_prevista" date,
	"situacao" text DEFAULT 'PREVISTO' NOT NULL,
	"observacao" text
);
--> statement-breakpoint
ALTER TABLE "plano_odonto" ADD CONSTRAINT "plano_odonto_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plano_odonto" ADD CONSTRAINT "plano_odonto_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plano_odonto" ADD CONSTRAINT "plano_odonto_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plano_odonto_procedimento" ADD CONSTRAINT "plano_odonto_procedimento_plano_id_plano_odonto_id_fk" FOREIGN KEY ("plano_id") REFERENCES "public"."plano_odonto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "plano_odonto_cidadao" ON "plano_odonto" USING btree ("cidadao_id","inicio");--> statement-breakpoint
CREATE INDEX "plano_odonto_proc_plano" ON "plano_odonto_procedimento" USING btree ("plano_id");