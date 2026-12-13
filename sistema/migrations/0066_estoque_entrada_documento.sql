ALTER TABLE "movimentacao_estoque" ADD COLUMN "tipo_entrada" text;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "nota_fiscal_numero" text;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "nota_fiscal_serie" text;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "nota_fiscal_data" date;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "nota_fiscal_valor" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "fornecedor" text;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "empenho" text;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "processo_licitatorio" text;--> statement-breakpoint
ALTER TABLE "movimentacao_estoque" ADD COLUMN "fonte_recurso" text;