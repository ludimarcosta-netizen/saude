CREATE TABLE "administracao_dose" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prescricao_item_id" uuid NOT NULL,
	"internacao_id" uuid NOT NULL,
	"administrado_por_id" uuid NOT NULL,
	"administrado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"observacao" text DEFAULT '' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "administracao_dose" ADD CONSTRAINT "administracao_dose_prescricao_item_id_prescricao_item_id_fk" FOREIGN KEY ("prescricao_item_id") REFERENCES "public"."prescricao_item"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "administracao_dose" ADD CONSTRAINT "administracao_dose_internacao_id_internacao_id_fk" FOREIGN KEY ("internacao_id") REFERENCES "public"."internacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "administracao_dose" ADD CONSTRAINT "administracao_dose_administrado_por_id_usuario_id_fk" FOREIGN KEY ("administrado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "administracao_item" ON "administracao_dose" USING btree ("prescricao_item_id","administrado_em");