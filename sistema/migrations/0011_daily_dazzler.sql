CREATE TABLE "evolucao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"internacao_id" uuid NOT NULL,
	"autor_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"texto" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "prescricao_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"internacao_id" uuid NOT NULL,
	"prescritor_id" uuid NOT NULL,
	"produto_id" uuid,
	"descricao" text NOT NULL,
	"dose" text NOT NULL,
	"via" text NOT NULL,
	"frequencia" text NOT NULL,
	"status" text DEFAULT 'ATIVA' NOT NULL,
	"suspensa_por_id" uuid,
	"motivo_suspensao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "evolucao" ADD CONSTRAINT "evolucao_internacao_id_internacao_id_fk" FOREIGN KEY ("internacao_id") REFERENCES "public"."internacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evolucao" ADD CONSTRAINT "evolucao_autor_id_usuario_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescricao_item" ADD CONSTRAINT "prescricao_item_internacao_id_internacao_id_fk" FOREIGN KEY ("internacao_id") REFERENCES "public"."internacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescricao_item" ADD CONSTRAINT "prescricao_item_prescritor_id_usuario_id_fk" FOREIGN KEY ("prescritor_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescricao_item" ADD CONSTRAINT "prescricao_item_produto_id_produto_id_fk" FOREIGN KEY ("produto_id") REFERENCES "public"."produto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescricao_item" ADD CONSTRAINT "prescricao_item_suspensa_por_id_usuario_id_fk" FOREIGN KEY ("suspensa_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "evolucao_internacao" ON "evolucao" USING btree ("internacao_id","criado_em");--> statement-breakpoint
CREATE INDEX "prescricao_internacao" ON "prescricao_item" USING btree ("internacao_id","status");