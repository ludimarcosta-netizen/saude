CREATE TABLE "protocolo_risco" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"vermelho" text[] DEFAULT '{}'::text[] NOT NULL,
	"laranja" text[] DEFAULT '{}'::text[] NOT NULL,
	"amarelo" text[] DEFAULT '{}'::text[] NOT NULL,
	"verde" text[] DEFAULT '{}'::text[] NOT NULL,
	"azul" text[] DEFAULT '{}'::text[] NOT NULL,
	"sinais_alerta" text
);
--> statement-breakpoint
ALTER TABLE "triagem" ADD COLUMN "protocolo_codigo" text;--> statement-breakpoint
ALTER TABLE "triagem" ADD COLUMN "sintomas" text;