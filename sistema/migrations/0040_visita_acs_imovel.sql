ALTER TABLE "visita_domiciliar" ADD COLUMN "hora_inicio" text;--> statement-breakpoint
ALTER TABLE "visita_domiciliar" ADD COLUMN "hora_fim" text;--> statement-breakpoint
ALTER TABLE "visita_domiciliar" ADD COLUMN "risco_dengue" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "visita_domiciliar" ADD COLUMN "nova_construcao" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "visita_domiciliar" ADD COLUMN "higiene" text;--> statement-breakpoint
ALTER TABLE "visita_domiciliar" ADD COLUMN "conservacao" text;--> statement-breakpoint
ALTER TABLE "visita_domiciliar" ADD COLUMN "compartilhada" boolean DEFAULT false NOT NULL;