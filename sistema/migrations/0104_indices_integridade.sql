CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vacinacao_cidadao_idx" ON "vacinacao" USING btree ("cidadao_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vacinacao_estab_aplicada_idx" ON "vacinacao" USING btree ("estabelecimento_id", "aplicada_em");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vacinacao_proxima_dose_idx" ON "vacinacao" USING btree ("proxima_dose") WHERE "proxima_dose" IS NOT NULL AND "excluido_em" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mov_estoque_lote_em_idx" ON "movimentacao_estoque" USING btree ("lote_id", "em");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mov_estoque_cidadao_em_idx" ON "movimentacao_estoque" USING btree ("cidadao_id", "em") WHERE "cidadao_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mov_estoque_em_idx" ON "movimentacao_estoque" USING btree ("em" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_log_entidade_idx" ON "audit_log" USING btree ("entidade", "entidade_id", "em" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_log_usuario_em_idx" ON "audit_log" USING btree ("usuario_id", "em" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_log_em_idx" ON "audit_log" USING btree ("em" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "envio_integracao_status_idx" ON "envio_integracao" USING btree ("status", "criado_em" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "envio_integracao_sistema_idx" ON "envio_integracao" USING btree ("sistema", "criado_em" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "aih_faixa_estab_ativa_idx" ON "aih_faixa" USING btree ("estabelecimento_id", "ativa");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "producao_amb_cidadao_idx" ON "producao_ambulatorial" USING btree ("cidadao_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lista_espera_cidadao_idx" ON "lista_espera" USING btree ("cidadao_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chamada_atendimento_cidadao_idx" ON "chamada_atendimento" USING btree ("cidadao_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "chegada_triagem_cidadao_idx" ON "chegada_triagem" USING btree ("cidadao_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fila_internacao_cidadao_idx" ON "fila_internacao" USING btree ("cidadao_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "passageiro_viagem_cidadao_idx" ON "passageiro_viagem" USING btree ("cidadao_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "internacao_responsavel_idx" ON "internacao" USING btree ("responsavel_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cidadao_fonetica_trgm_idx" ON "cidadao" USING gin ("chave_fonetica" gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "produto_nome_lower_idx" ON "produto" USING btree (lower("nome")) WHERE "excluido_em" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cidadao_cpf_ativo_uniq" ON "cidadao" USING btree ("cpf") WHERE "excluido_em" IS NULL AND "cpf" IS NOT NULL AND "cpf" <> '';
