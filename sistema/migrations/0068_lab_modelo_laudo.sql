CREATE TABLE "exame_lab_linha" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exame_id" uuid NOT NULL,
	"ordem" integer NOT NULL,
	"campo" text NOT NULL,
	"identacao" integer DEFAULT 0 NOT NULL,
	"negrito" boolean DEFAULT false NOT NULL,
	"valor" text,
	"unidade" text,
	"referencia" text,
	"alterado" boolean
);
--> statement-breakpoint
CREATE TABLE "lab_modelo_linha" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"procedimento" text NOT NULL,
	"ordem" integer NOT NULL,
	"campo" text NOT NULL,
	"identacao" integer DEFAULT 0 NOT NULL,
	"digitavel" boolean DEFAULT true NOT NULL,
	"unidade" text,
	"valor_padrao" text,
	"negrito" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "lab_modelo_referencia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"linha_id" uuid NOT NULL,
	"idade_min_dias" integer DEFAULT 0 NOT NULL,
	"idade_max_dias" integer DEFAULT 43800 NOT NULL,
	"sexo" text DEFAULT 'A' NOT NULL,
	"texto" text NOT NULL,
	"minimo" numeric,
	"maximo" numeric
);
--> statement-breakpoint
ALTER TABLE "exame_lab_linha" ADD CONSTRAINT "exame_lab_linha_exame_id_exame_lab_id_fk" FOREIGN KEY ("exame_id") REFERENCES "public"."exame_lab"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_modelo_referencia" ADD CONSTRAINT "lab_modelo_referencia_linha_id_lab_modelo_linha_id_fk" FOREIGN KEY ("linha_id") REFERENCES "public"."lab_modelo_linha"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exame_lab_linha_ordem" ON "exame_lab_linha" USING btree ("exame_id","ordem");--> statement-breakpoint
CREATE UNIQUE INDEX "lab_modelo_linha_unica" ON "lab_modelo_linha" USING btree ("procedimento","ordem") WHERE "lab_modelo_linha"."excluido_em" is null;--> statement-breakpoint
CREATE INDEX "lab_modelo_referencia_linha" ON "lab_modelo_referencia" USING btree ("linha_id");