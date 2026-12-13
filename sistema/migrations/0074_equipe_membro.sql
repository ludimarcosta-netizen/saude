CREATE TABLE "equipe_membro" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"equipe_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"microarea" text,
	"equipe_minima" boolean DEFAULT false NOT NULL,
	"entrada_em" date NOT NULL,
	"saida_em" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "equipe_membro" ADD CONSTRAINT "equipe_membro_equipe_id_equipe_id_fk" FOREIGN KEY ("equipe_id") REFERENCES "public"."equipe"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipe_membro" ADD CONSTRAINT "equipe_membro_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "equipe_membro_ativo" ON "equipe_membro" USING btree ("equipe_id","usuario_id") WHERE "equipe_membro"."saida_em" is null and "equipe_membro"."excluido_em" is null;--> statement-breakpoint
CREATE INDEX "equipe_membro_usuario" ON "equipe_membro" USING btree ("usuario_id");