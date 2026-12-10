import { XMLParser } from "fast-xml-parser";

export interface EstabelecimentoCnes {
  cnes: string;
  nome: string;
  profissionais: { cns: string; nome: string; cbo: string }[];
}

/**
 * Lê um XML de CNES. Os nomes de tag abaixo são provisórios e DEVEM ser conferidos
 * com o layout oficial do arquivo exportado pelo CNESNet (ver docs/integracoes.md).
 */
export function lerCnesXml(xml: string): EstabelecimentoCnes[] {
  const doc = new XMLParser({ ignoreAttributes: false, parseTagValue: false }).parse(xml);
  const lista = [doc?.cnes?.estabelecimento ?? []].flat();
  return lista.map((e: Record<string, unknown>) => ({
    cnes: String(e.codigo ?? ""),
    nome: String(e.nome ?? ""),
    profissionais: [((e.profissionais as { profissional?: unknown })?.profissional ?? [])]
      .flat()
      .map((p) => {
        const x = p as Record<string, unknown>;
        return { cns: String(x.cns ?? ""), nome: String(x.nome ?? ""), cbo: String(x.cbo ?? "") };
      }),
  }));
}
