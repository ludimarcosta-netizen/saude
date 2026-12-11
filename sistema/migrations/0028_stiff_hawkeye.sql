CREATE TABLE "plano_odonto_dente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plano_id" uuid NOT NULL,
	"dente" integer NOT NULL,
	"ausente" boolean DEFAULT false NOT NULL,
	"extraido" boolean DEFAULT false NOT NULL,
	"extracao_prevista" boolean DEFAULT false NOT NULL,
	"raio_x" boolean DEFAULT false NOT NULL,
	"sulco_pigmentado" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "plano_odonto_dente" ADD CONSTRAINT "plano_odonto_dente_plano_id_plano_odonto_id_fk" FOREIGN KEY ("plano_id") REFERENCES "public"."plano_odonto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "plano_odonto_dente_unico" ON "plano_odonto_dente" USING btree ("plano_id","dente");