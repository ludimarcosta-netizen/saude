CREATE TABLE "etnia" (
	"codigo" text PRIMARY KEY NOT NULL,
	"nome" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cidadao" ADD COLUMN "etnia" text;