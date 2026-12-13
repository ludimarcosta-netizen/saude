ALTER TABLE "agendamento" ADD COLUMN "numero" bigint NOT NULL GENERATED ALWAYS AS IDENTITY (sequence name "agendamento_numero_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1);--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "ficha" integer;--> statement-breakpoint
CREATE UNIQUE INDEX "agendamento_numero" ON "agendamento" USING btree ("numero");