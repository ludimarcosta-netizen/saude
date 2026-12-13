CREATE TABLE "pni_faixa_etaria" (
	"id" integer PRIMARY KEY NOT NULL,
	"descricao" text NOT NULL,
	"ini_anos" integer NOT NULL,
	"ini_meses" integer NOT NULL,
	"ini_dias" integer NOT NULL,
	"fim_anos" integer NOT NULL,
	"fim_meses" integer NOT NULL,
	"fim_dias" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pni_incompatibilidade" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"imunobiologico" text NOT NULL,
	"incompativel" text NOT NULL,
	"min_dias" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pni_regra" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"imunobiologico" text NOT NULL,
	"dose" text NOT NULL,
	"faixa_id" integer,
	"estrategia" text,
	"tipo" text NOT NULL,
	"dias_aprazamento" integer,
	"dose_aprazamento" text,
	"min_dias_dose_anterior" integer
);
--> statement-breakpoint
ALTER TABLE "pni_incompatibilidade" ADD CONSTRAINT "pni_incompatibilidade_imunobiologico_pni_imunobiologico_codigo_fk" FOREIGN KEY ("imunobiologico") REFERENCES "public"."pni_imunobiologico"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pni_incompatibilidade" ADD CONSTRAINT "pni_incompatibilidade_incompativel_pni_imunobiologico_codigo_fk" FOREIGN KEY ("incompativel") REFERENCES "public"."pni_imunobiologico"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pni_regra" ADD CONSTRAINT "pni_regra_imunobiologico_pni_imunobiologico_codigo_fk" FOREIGN KEY ("imunobiologico") REFERENCES "public"."pni_imunobiologico"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pni_regra" ADD CONSTRAINT "pni_regra_dose_pni_dose_codigo_fk" FOREIGN KEY ("dose") REFERENCES "public"."pni_dose"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pni_regra" ADD CONSTRAINT "pni_regra_faixa_id_pni_faixa_etaria_id_fk" FOREIGN KEY ("faixa_id") REFERENCES "public"."pni_faixa_etaria"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pni_regra" ADD CONSTRAINT "pni_regra_estrategia_pni_estrategia_codigo_fk" FOREIGN KEY ("estrategia") REFERENCES "public"."pni_estrategia"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pni_regra" ADD CONSTRAINT "pni_regra_dose_aprazamento_pni_dose_codigo_fk" FOREIGN KEY ("dose_aprazamento") REFERENCES "public"."pni_dose"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pni_incompatibilidade_par" ON "pni_incompatibilidade" USING btree ("imunobiologico","incompativel");--> statement-breakpoint
CREATE INDEX "pni_regra_imunobiologico" ON "pni_regra" USING btree ("imunobiologico","dose");