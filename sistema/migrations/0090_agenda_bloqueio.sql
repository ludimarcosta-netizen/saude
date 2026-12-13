ALTER TABLE "agenda_horario" ADD COLUMN "bloqueado" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "agenda_horario" ADD COLUMN "motivo_bloqueio" text;