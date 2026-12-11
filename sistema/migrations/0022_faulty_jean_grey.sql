CREATE TABLE "visita_domiciliar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"data_visita" date NOT NULL,
	"turno" integer,
	"desfecho" integer DEFAULT 1 NOT NULL,
	"motivos" text[] DEFAULT '{}' NOT NULL,
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "visita_domiciliar" ADD CONSTRAINT "visita_domiciliar_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visita_domiciliar" ADD CONSTRAINT "visita_domiciliar_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visita_domiciliar" ADD CONSTRAINT "visita_domiciliar_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "visita_cidadao" ON "visita_domiciliar" USING btree ("cidadao_id","data_visita");--> statement-breakpoint
CREATE INDEX "visita_unidade" ON "visita_domiciliar" USING btree ("estabelecimento_id","data_visita");