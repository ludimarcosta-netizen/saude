CREATE TABLE "atendimento_diagnostico" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"atendimento_id" uuid NOT NULL,
	"cid10" text NOT NULL,
	"situacao" text DEFAULT 'CONFIRMADO' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "atendimento_diagnostico" ADD CONSTRAINT "atendimento_diagnostico_atendimento_id_atendimento_id_fk" FOREIGN KEY ("atendimento_id") REFERENCES "public"."atendimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "atendimento_diagnostico_unico" ON "atendimento_diagnostico" USING btree ("atendimento_id","cid10");