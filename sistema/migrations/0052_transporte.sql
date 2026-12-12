CREATE TABLE "passageiro_viagem" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"viagem_id" uuid NOT NULL,
	"cidadao_id" uuid NOT NULL,
	"acompanhante" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "veiculo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"placa" text NOT NULL,
	"modelo" text NOT NULL,
	"ano" integer,
	"lugares" integer,
	"terceirizado" boolean DEFAULT false NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "viagem" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"estabelecimento_id" uuid NOT NULL,
	"veiculo_id" uuid NOT NULL,
	"motorista_id" uuid,
	"local_saida" text NOT NULL,
	"destino" text NOT NULL,
	"data_saida" date NOT NULL,
	"hora_saida" text,
	"data_retorno" date,
	"km_saida" integer,
	"km_retorno" integer,
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "passageiro_viagem" ADD CONSTRAINT "passageiro_viagem_viagem_id_viagem_id_fk" FOREIGN KEY ("viagem_id") REFERENCES "public"."viagem"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passageiro_viagem" ADD CONSTRAINT "passageiro_viagem_cidadao_id_cidadao_id_fk" FOREIGN KEY ("cidadao_id") REFERENCES "public"."cidadao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "viagem" ADD CONSTRAINT "viagem_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "viagem" ADD CONSTRAINT "viagem_veiculo_id_veiculo_id_fk" FOREIGN KEY ("veiculo_id") REFERENCES "public"."veiculo"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "viagem" ADD CONSTRAINT "viagem_motorista_id_usuario_id_fk" FOREIGN KEY ("motorista_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "passageiro_viagem_unico" ON "passageiro_viagem" USING btree ("viagem_id","cidadao_id");--> statement-breakpoint
CREATE INDEX "passageiro_viagem_viagem" ON "passageiro_viagem" USING btree ("viagem_id");--> statement-breakpoint
CREATE UNIQUE INDEX "veiculo_placa" ON "veiculo" USING btree ("placa") WHERE excluido_em is null;--> statement-breakpoint
CREATE INDEX "viagem_data" ON "viagem" USING btree ("estabelecimento_id","data_saida");