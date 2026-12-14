import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, municipioConfig } from "@/db/schema";
import { fusoValido } from "@/lib/domain/data-hora";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export interface ConfigMunicipio {
  nome: string;
  uf: string;
  ibge: string | null;
  cnpj: string | null;
  orgaoSaude: string;
  siglaOrgao: string;
  fusoHorario: string;
  telefone: string | null;
  endereco: string | null;
}

function fallbackEnv(): ConfigMunicipio {
  return {
    nome: process.env.MUNICIPIO_NOME || "Município",
    uf: process.env.MUNICIPIO_UF || "GO",
    ibge: process.env.ESUS_IBGE || null,
    cnpj: process.env.ESUS_CNPJ || null,
    orgaoSaude: process.env.MUNICIPIO_ORGAO || "Secretaria Municipal de Saúde",
    siglaOrgao: process.env.MUNICIPIO_SIGLA || process.env.BPA_SIGLA || "SMS",
    fusoHorario: process.env.MUNICIPIO_FUSO || "America/Sao_Paulo",
    telefone: null,
    endereco: null,
  };
}

let cache: { v: ConfigMunicipio; exp: number } | null = null;
export function limparCacheMunicipio(): void {
  cache = null;
}

export async function obterConfigMunicipio(db: Db): Promise<ConfigMunicipio> {
  if (process.env.NODE_ENV !== "test" && cache && cache.exp > Date.now()) {
    return cache.v;
  }
  try {
    const [row] = await db.select().from(municipioConfig).limit(1);
    const cfg: ConfigMunicipio = row
      ? {
          nome: row.nome,
          uf: row.uf,
          ibge: row.ibge,
          cnpj: row.cnpj,
          orgaoSaude: row.orgaoSaude,
          siglaOrgao: row.siglaOrgao,
          fusoHorario: row.fusoHorario,
          telefone: row.telefone,
          endereco: row.endereco,
        }
      : fallbackEnv();
    if (process.env.NODE_ENV !== "test") {
      cache = { v: cfg, exp: Date.now() + 60_000 };
    }
    return cfg;
  } catch {
    return fallbackEnv();
  }
}

const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);

export const municipioConfigSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do município").max(120),
  uf: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "UF deve ter 2 letras"),
  ibge: z.preprocess(vazio, z.string().trim().regex(/^\d{7}$/, "IBGE deve ter 7 dígitos").optional()),
  cnpj: z.preprocess(vazio, z.string().trim().regex(/^\d{14}$/, "CNPJ deve ter 14 dígitos (somente números)").optional()),
  orgaoSaude: z.string().trim().min(3, "Informe o órgão de saúde").max(180),
  siglaOrgao: z.string().trim().min(2, "Informe a sigla").max(20),
  fusoHorario: z.string().trim().refine(fusoValido, "Fuso horário IANA inválido"),
  telefone: z.preprocess(vazio, z.string().trim().max(30).optional()),
  endereco: z.preprocess(vazio, z.string().trim().max(240).optional()),
});

export async function salvarConfigMunicipio(db: Db, ator: Ator, entrada: z.input<typeof municipioConfigSchema>): Promise<ConfigMunicipio> {
  exigir(ator.perfil, "usuario:gerir");
  const d = municipioConfigSchema.parse(entrada);
  const salvo = await db.transaction(async (tx) => {
    const [antes] = await tx.select().from(municipioConfig).limit(1);
    const valores = {
      id: 1,
      nome: d.nome,
      uf: d.uf,
      ibge: d.ibge ?? null,
      cnpj: d.cnpj ?? null,
      orgaoSaude: d.orgaoSaude,
      siglaOrgao: d.siglaOrgao,
      fusoHorario: d.fusoHorario,
      telefone: d.telefone ?? null,
      endereco: d.endereco ?? null,
      atualizadoEm: new Date(),
    };
    const [row] = await tx
      .insert(municipioConfig)
      .values(valores)
      .onConflictDoUpdate({ target: municipioConfig.id, set: valores })
      .returning();
    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: ator.perfil,
      entidade: "municipio_config",
      entidadeId: "1",
      acao: antes ? "ALTERACAO" : "INCLUSAO",
      antes: antes ?? null,
      depois: row,
    });
    return row;
  });
  limparCacheMunicipio();
  return {
    nome: salvo.nome,
    uf: salvo.uf,
    ibge: salvo.ibge,
    cnpj: salvo.cnpj,
    orgaoSaude: salvo.orgaoSaude,
    siglaOrgao: salvo.siglaOrgao,
    fusoHorario: salvo.fusoHorario,
    telefone: salvo.telefone,
    endereco: salvo.endereco,
  };
}
