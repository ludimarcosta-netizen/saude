CREATE TABLE "sigtap_ocupacao" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sigtap_procedimento" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"sexo" text NOT NULL,
	"valor_sa" bigint NOT NULL,
	"valor_sh" bigint NOT NULL,
	"valor_sp" bigint NOT NULL,
	"competencia" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sigtap_procedimento_ocupacao" (
	"procedimento" text NOT NULL,
	"ocupacao" text NOT NULL,
	CONSTRAINT "sigtap_procedimento_ocupacao_procedimento_ocupacao_pk" PRIMARY KEY("procedimento","ocupacao")
);
--> statement-breakpoint
ALTER TABLE "atendimento" ADD COLUMN "procedimento" text;--> statement-breakpoint
ALTER TABLE "usuario" ADD COLUMN "cbo" text;