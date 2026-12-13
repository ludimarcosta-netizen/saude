CREATE TABLE "cota_agenda" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"destino_id" uuid NOT NULL,
	"origem_id" uuid,
	"profissional_id" uuid,
	"inicio" date NOT NULL,
	"fim" date NOT NULL,
	"quantidade" integer NOT NULL,
	"bloqueia" boolean DEFAULT false NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"observacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "agendamento" ADD COLUMN "origem_estabelecimento_id" uuid;--> statement-breakpoint
ALTER TABLE "cota_agenda" ADD CONSTRAINT "cota_agenda_destino_id_estabelecimento_id_fk" FOREIGN KEY ("destino_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cota_agenda" ADD CONSTRAINT "cota_agenda_origem_id_estabelecimento_id_fk" FOREIGN KEY ("origem_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cota_agenda" ADD CONSTRAINT "cota_agenda_profissional_id_usuario_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cota_agenda_destino" ON "cota_agenda" USING btree ("destino_id","inicio","fim");--> statement-breakpoint
ALTER TABLE "agendamento" ADD CONSTRAINT "agendamento_origem_estabelecimento_id_estabelecimento_id_fk" FOREIGN KEY ("origem_estabelecimento_id") REFERENCES "public"."estabelecimento"("id") ON DELETE no action ON UPDATE no action;