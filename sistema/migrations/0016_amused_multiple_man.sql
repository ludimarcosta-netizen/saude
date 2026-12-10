ALTER TABLE "lote_estoque" ADD COLUMN "cnpj_fabricante" text;--> statement-breakpoint
ALTER TABLE "produto" ADD COLUMN "catmat" text;--> statement-breakpoint
ALTER TABLE "produto" ADD COLUMN "tipo_produto" text DEFAULT 'B' NOT NULL;