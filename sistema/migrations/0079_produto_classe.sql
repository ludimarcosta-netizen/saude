CREATE TABLE "produto_classe" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"medicamento" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "produto" ADD COLUMN "classe_codigo" text;--> statement-breakpoint
ALTER TABLE "produto" ADD COLUMN "concentracao" text;