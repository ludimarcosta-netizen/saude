CREATE TABLE "receita" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"atendimento_id" uuid,
	"emitida_em" date NOT NULL,
	"validade_dias" integer DEFAULT 30 NOT NULL,
	"uso_continuo" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "receita_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"receita_id" uuid NOT NULL,
	"produto_id" uuid,
	"medicamento" text NOT NULL,
	"concentracao" text,
	"posologia" text NOT NULL,
	"quantidade" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "receita" ADD CONSTRAINT "receita_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receita" ADD CONSTRAINT "receita_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receita" ADD CONSTRAINT "receita_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receita" ADD CONSTRAINT "receita_atendimento_id_atendimento_id_fk" FOREIGN KEY ("atendimento_id") REFERENCES "public"."atendimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receita_item" ADD CONSTRAINT "receita_item_receita_id_receita_id_fk" FOREIGN KEY ("receita_id") REFERENCES "public"."receita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receita_item" ADD CONSTRAINT "receita_item_produto_id_produto_id_fk" FOREIGN KEY ("produto_id") REFERENCES "public"."produto"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "receita_cidadao" ON "receita" USING btree ("cidadao_id","emitida_em");--> statement-breakpoint
CREATE INDEX "receita_atendimento" ON "receita" USING btree ("atendimento_id");--> statement-breakpoint
CREATE INDEX "receita_item_receita" ON "receita_item" USING btree ("receita_id");