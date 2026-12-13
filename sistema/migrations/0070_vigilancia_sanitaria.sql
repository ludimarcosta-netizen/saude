CREATE TABLE "visa_estabelecimento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo_pessoa" text NOT NULL,
	"nome" text NOT NULL,
	"documento" text,
	"nome_fantasia" text,
	"proprietario" text,
	"contador" text,
	"inscricao_municipal" text,
	"alvara" text,
	"area_m2" numeric(10, 2),
	"inicio_atividade" date,
	"cnaes" text[] DEFAULT '{}'::text[] NOT NULL,
	"contato" text,
	"email" text,
	"telefone1" text,
	"telefone2" text,
	"cep" text,
	"logradouro" text,
	"numero" text,
	"complemento" text,
	"bairro" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "visa_visita" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_visa_id" uuid NOT NULL,
	"unidade_id" uuid NOT NULL,
	"data" date NOT NULL,
	"hora" text,
	"situacao" text NOT NULL,
	"processo" text,
	"observacao" text,
	"agentes" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "visa_visita_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visita_id" uuid NOT NULL,
	"procedimento" text NOT NULL,
	"executor_id" uuid NOT NULL,
	"observacao" text
);
--> statement-breakpoint
ALTER TABLE "visa_visita" ADD CONSTRAINT "visa_visita_estabelecimento_visa_id_visa_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_visa_id") REFERENCES "public"."visa_estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visa_visita" ADD CONSTRAINT "visa_visita_unidade_id_estabelecimento_id_fk" FOREIGN KEY ("unidade_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visa_visita_item" ADD CONSTRAINT "visa_visita_item_visita_id_visa_visita_id_fk" FOREIGN KEY ("visita_id") REFERENCES "public"."visa_visita"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visa_visita_item" ADD CONSTRAINT "visa_visita_item_executor_id_usuario_id_fk" FOREIGN KEY ("executor_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "visa_estabelecimento_documento" ON "visa_estabelecimento" USING btree ("documento") WHERE "visa_estabelecimento"."documento" is not null and "visa_estabelecimento"."excluido_em" is null;--> statement-breakpoint
CREATE INDEX "visa_estabelecimento_nome" ON "visa_estabelecimento" USING btree ("nome");--> statement-breakpoint
CREATE INDEX "visa_visita_unidade_data" ON "visa_visita" USING btree ("unidade_id","data");--> statement-breakpoint
CREATE INDEX "visa_visita_item_visita" ON "visa_visita_item" USING btree ("visita_id");