ALTER TABLE "triagem" ADD COLUMN "profissional_destino_id" uuid;--> statement-breakpoint
ALTER TABLE "triagem" ADD COLUMN "agendamento_id" uuid;--> statement-breakpoint
ALTER TABLE "triagem" ADD CONSTRAINT "triagem_profissional_destino_id_usuario_id_fk" FOREIGN KEY ("profissional_destino_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "triagem" ADD CONSTRAINT "triagem_agendamento_id_agendamento_id_fk" FOREIGN KEY ("agendamento_id") REFERENCES "public"."agendamento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "triagem_destino" ON "triagem" USING btree ("estabelecimento_id","profissional_destino_id","medida_em");