CREATE TABLE "risco_familiar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"familia_id" uuid NOT NULL,
	"data" date NOT NULL,
	"acamados" integer DEFAULT 0 NOT NULL,
	"deficientes_fisicos" integer DEFAULT 0 NOT NULL,
	"deficientes_mentais" integer DEFAULT 0 NOT NULL,
	"desnutricao" integer DEFAULT 0 NOT NULL,
	"dependentes_quimicos" integer DEFAULT 0 NOT NULL,
	"desempregados" integer DEFAULT 0 NOT NULL,
	"analfabetos" integer DEFAULT 0 NOT NULL,
	"menores_seis_meses" integer DEFAULT 0 NOT NULL,
	"maiores_setenta_anos" integer DEFAULT 0 NOT NULL,
	"hipertensos" integer DEFAULT 0 NOT NULL,
	"diabeticos" integer DEFAULT 0 NOT NULL,
	"baixa_condicao_saneamento" boolean DEFAULT false NOT NULL,
	"moradores_por_comodo" integer DEFAULT 0 NOT NULL,
	"escore" integer NOT NULL,
	"risco" text NOT NULL,
	"registrado_por_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "risco_familiar" ADD CONSTRAINT "risco_familiar_familia_id_familia_id_fk" FOREIGN KEY ("familia_id") REFERENCES "public"."familia"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risco_familiar" ADD CONSTRAINT "risco_familiar_registrado_por_id_usuario_id_fk" FOREIGN KEY ("registrado_por_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "risco_familiar_familia" ON "risco_familiar" USING btree ("familia_id","data");