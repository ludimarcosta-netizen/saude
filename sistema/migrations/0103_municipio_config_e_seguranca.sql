CREATE TABLE "municipio_config" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"nome" text NOT NULL,
	"uf" text DEFAULT 'GO' NOT NULL,
	"ibge" text,
	"cnpj" text,
	"orgao_saude" text DEFAULT 'Secretaria Municipal de Saúde' NOT NULL,
	"sigla_orgao" text DEFAULT 'SMS' NOT NULL,
	"fuso_horario" text DEFAULT 'America/Sao_Paulo' NOT NULL,
	"telefone" text,
	"endereco" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "municipio_config_singleton" CHECK ("municipio_config"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "estabelecimento" DROP CONSTRAINT "estabelecimento_cnes_unique";--> statement-breakpoint
ALTER TABLE "usuario" DROP CONSTRAINT "usuario_login_unique";--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "estabelecimento_id" uuid;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "perfil" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "ip" text;--> statement-breakpoint
ALTER TABLE "usuario" ADD COLUMN "token_versao" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "estabelecimento_cnes_ativo_uniq" ON "estabelecimento" USING btree ("cnes") WHERE "estabelecimento"."excluido_em" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "usuario_login_ativo_uniq" ON "usuario" USING btree ("login") WHERE "usuario"."excluido_em" is null;