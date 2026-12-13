CREATE TABLE "dominio_pessoal" (
	"tipo" text NOT NULL,
	"codigo" text NOT NULL,
	"nome" text NOT NULL,
	CONSTRAINT "dominio_pessoal_tipo_codigo_pk" PRIMARY KEY("tipo","codigo")
);
--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "rg" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "rg_orgao_emissor" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "rg_uf" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "rg_emissao_em" date;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "pis" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "dnv" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "estado_civil" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "grau_instrucao" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "religiao" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "ocupacao_cbo" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "foto_caminho" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "foto_sha256" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "foto_ext" text;--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "foto_em" timestamp with time zone;