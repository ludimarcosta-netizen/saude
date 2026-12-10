CREATE TABLE "senha" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"prioridade" boolean DEFAULT false NOT NULL,
	"numero" integer NOT NULL,
	"status" text DEFAULT 'AGUARDANDO' NOT NULL,
	"guiche" text,
	"emitida_em" timestamp with time zone DEFAULT now() NOT NULL,
	"chamada_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "senha" ADD CONSTRAINT "senha_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "senha_numero_unico" ON "senha" USING btree ("estabelecimento_id","dia","prioridade","numero");--> statement-breakpoint
CREATE INDEX "senha_fila" ON "senha" USING btree ("estabelecimento_id","dia","status");