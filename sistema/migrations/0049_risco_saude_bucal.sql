CREATE TABLE "risco_saude_bucal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"registrado_por_id" uuid NOT NULL,
	"criterios" jsonb NOT NULL,
	"pontos" integer NOT NULL,
	"risco" text NOT NULL,
	"crianca" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "risco_saude_bucal" ADD CONSTRAINT "risco_saude_bucal_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risco_saude_bucal" ADD CONSTRAINT "risco_saude_bucal_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risco_saude_bucal" ADD CONSTRAINT "risco_saude_bucal_registrado_por_id_usuario_id_fk" FOREIGN KEY ("registrado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "risco_bucal_cidadao" ON "risco_saude_bucal" USING btree ("cidadao_id","criado_em");