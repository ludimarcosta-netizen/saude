"use client";
import { createContext, useContext, type ReactNode } from "react";

export interface MunicipioPublico {
  nome: string;
  uf: string;
  orgaoSaude: string;
  siglaOrgao: string;
  fusoHorario: string;
}

const PADRAO: MunicipioPublico = {
  nome: "Município",
  uf: "GO",
  orgaoSaude: "Secretaria Municipal de Saúde",
  siglaOrgao: "SMS",
  fusoHorario: "America/Sao_Paulo",
};

const Ctx = createContext<MunicipioPublico>(PADRAO);

export function MunicipioProvider({ value, children }: { value: MunicipioPublico; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMunicipio(): MunicipioPublico {
  return useContext(Ctx);
}
