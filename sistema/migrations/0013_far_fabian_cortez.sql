CREATE TABLE "aih" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"internacao_id" uuid NOT NULL,
	"numero_aih" text NOT NULL,
	"orgao_emissor" text NOT NULL,
	"municipio_hospital" text NOT NULL,
	"especialidade" text NOT NULL,
	"modalidade" text DEFAULT '02' NOT NULL,
	"data_emissao" date NOT NULL,
	"procedimento_realizado" text NOT NULL,
	"motivo_saida" text NOT NULL,
	"doc_medico_solicitante" text NOT NULL,
	"doc_medico_responsavel" text NOT NULL,
	"doc_diretor_clinico" text NOT NULL,
	"doc_autorizador" text NOT NULL,
	"raca_cor" text NOT NULL,
	"nacionalidade" text DEFAULT '010' NOT NULL,
	"tipo_logradouro" text NOT NULL,
	"logradouro" text NOT NULL,
	"numero_endereco" text NOT NULL,
	"complemento" text,
	"bairro" text NOT NULL,
	"municipio_residencia" text NOT NULL,
	"uf" text NOT NULL,
	"cep" text,
	"prontuario" text NOT NULL,
	"nome_responsavel" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "aih" ADD CONSTRAINT "aih_internacao_id_internacao_id_fk" FOREIGN KEY ("internacao_id") REFERENCES "public"."internacao"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "aih_internacao" ON "aih" USING btree ("internacao_id");--> statement-breakpoint
CREATE UNIQUE INDEX "aih_numero" ON "aih" USING btree ("numero_aih");