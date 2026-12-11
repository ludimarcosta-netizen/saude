CREATE TABLE "pedido_distribuicao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"solicitante_id" uuid NOT NULL,
	"fornecedor_id" uuid NOT NULL,
	"solicitado_por_id" uuid NOT NULL,
	"solicitado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"status" text DEFAULT 'SOLICITADO' NOT NULL,
	"observacao" text,
	"atendido_por_id" uuid,
	"atendido_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "pedido_distribuicao_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pedido_id" uuid NOT NULL,
	"produto_id" uuid NOT NULL,
	"quantidade_solicitada" integer NOT NULL,
	"quantidade_atendida" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pedido_distribuicao" ADD CONSTRAINT "pedido_distribuicao_solicitante_id_estabelecimento_id_fk" FOREIGN KEY ("solicitante_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_distribuicao" ADD CONSTRAINT "pedido_distribuicao_fornecedor_id_estabelecimento_id_fk" FOREIGN KEY ("fornecedor_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_distribuicao" ADD CONSTRAINT "pedido_distribuicao_solicitado_por_id_usuario_id_fk" FOREIGN KEY ("solicitado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_distribuicao" ADD CONSTRAINT "pedido_distribuicao_atendido_por_id_usuario_id_fk" FOREIGN KEY ("atendido_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_distribuicao_item" ADD CONSTRAINT "pedido_distribuicao_item_pedido_id_pedido_distribuicao_id_fk" FOREIGN KEY ("pedido_id") REFERENCES "public"."pedido_distribuicao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedido_distribuicao_item" ADD CONSTRAINT "pedido_distribuicao_item_produto_id_produto_id_fk" FOREIGN KEY ("produto_id") REFERENCES "public"."produto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pedido_dist_solicitante" ON "pedido_distribuicao" USING btree ("solicitante_id","solicitado_em");--> statement-breakpoint
CREATE INDEX "pedido_dist_fornecedor" ON "pedido_distribuicao" USING btree ("fornecedor_id","status");--> statement-breakpoint
CREATE INDEX "pedido_dist_item_pedido" ON "pedido_distribuicao_item" USING btree ("pedido_id");