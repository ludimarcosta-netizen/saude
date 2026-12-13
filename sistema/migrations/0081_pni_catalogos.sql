CREATE TABLE "pni_dose" (
	"codigo" text PRIMARY KEY NOT NULL,
	"descricao" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pni_estrategia" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pni_grupo_atendimento" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pni_imunobiologico" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"sigla" text,
	"aplicavel_gestante" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pni_local_aplicacao" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pni_lote" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"imunobiologico" text NOT NULL,
	"lote" text NOT NULL,
	"validade" date,
	"produtor_codigo" text,
	"ativo" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pni_produtor" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pni_via_administracao" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pni_lote" ADD CONSTRAINT "pni_lote_imunobiologico_pni_imunobiologico_codigo_fk" FOREIGN KEY ("imunobiologico") REFERENCES "public"."pni_imunobiologico"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pni_lote" ADD CONSTRAINT "pni_lote_produtor_codigo_pni_produtor_codigo_fk" FOREIGN KEY ("produtor_codigo") REFERENCES "public"."pni_produtor"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pni_lote_unico" ON "pni_lote" USING btree ("imunobiologico","lote",coalesce("validade", '1900-01-01'));