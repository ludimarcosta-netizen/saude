CREATE TABLE "aih_procedimento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aih_id" uuid NOT NULL,
	"procedimento" text NOT NULL,
	"quantidade" integer DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "aih_procedimento" ADD CONSTRAINT "aih_procedimento_aih_id_aih_id_fk" FOREIGN KEY ("aih_id") REFERENCES "public"."aih"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "aih_procedimento_unico" ON "aih_procedimento" USING btree ("aih_id","procedimento");