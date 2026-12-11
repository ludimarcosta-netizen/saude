CREATE TABLE "domicilio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"equipe_id" uuid,
	"cep" text,
	"logradouro" text,
	"numero" text,
	"complemento" text,
	"bairro" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "equipe" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"ine" text NOT NULL,
	"nome" text NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone,
	CONSTRAINT "equipe_ine_unique" UNIQUE("ine")
);
--> statement-breakpoint
CREATE TABLE "familia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"domicilio_id" uuid NOT NULL,
	"numero" text,
	"bolsa_familia" boolean DEFAULT false NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "familia_membro" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"familia_id" uuid NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"responsavel" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "domicilio" ADD CONSTRAINT "domicilio_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "domicilio" ADD CONSTRAINT "domicilio_equipe_id_equipe_id_fk" FOREIGN KEY ("equipe_id") REFERENCES "public"."equipe"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipe" ADD CONSTRAINT "equipe_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "familia" ADD CONSTRAINT "familia_domicilio_id_domicilio_id_fk" FOREIGN KEY ("domicilio_id") REFERENCES "public"."domicilio"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "familia_membro" ADD CONSTRAINT "familia_membro_familia_id_familia_id_fk" FOREIGN KEY ("familia_id") REFERENCES "public"."familia"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "familia_membro" ADD CONSTRAINT "familia_membro_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "domicilio_estab" ON "domicilio" USING btree ("estabelecimento_id");--> statement-breakpoint
CREATE INDEX "familia_domicilio" ON "familia" USING btree ("domicilio_id");--> statement-breakpoint
CREATE UNIQUE INDEX "familia_membro_unico" ON "familia_membro" USING btree ("familia_id","cidadao_id");--> statement-breakpoint
CREATE UNIQUE INDEX "familia_um_responsavel" ON "familia_membro" USING btree ("familia_id") WHERE responsavel;--> statement-breakpoint
CREATE INDEX "familia_membro_cidadao" ON "familia_membro" USING btree ("cidadao_id");