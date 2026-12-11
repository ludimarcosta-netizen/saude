import { describe, expect, it } from "vitest";
import { desserializar } from "@/lib/integracoes/esus/thrift";
import { ESQ_VISITA_MASTER, serializarFichaVisitaDomiciliar, validarFichaVisitaDomiciliar, type FichaVisitaDomiciliar } from "@/lib/integracoes/esus/visita-domiciliar";
import { MOTIVO_VISITA_LEDI, separarTipoLogradouro, UF_DNE } from "@/lib/integracoes/esus/dominios";
import { MOTIVOS_VISITA } from "@/server/visita";

function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0); for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const agora = Date.parse("2026-12-11T15:00:00Z");
const base = (): FichaVisitaDomiciliar => ({
  uuidFicha: "11111111-2222-3333-4444-555555555555-0001", tpCdsOrigem: 3,
  headerTransport: { profissionalCNS: cns("7000000000001"), cboCodigo_2002: "515105", cnes: "7743246", dataAtendimento: agora - 1000, codigoIbgeMunicipio: "5205471" },
  visitasDomiciliares: [{ turno: 1, dtNascimento: Date.parse("1980-01-01T12:00:00Z"), sexo: 1, motivosVisita: [11, 29], desfecho: 1, microArea: "01", stForaArea: false, tipoDeImovel: 1, cnsCidadao: cns("7000000000002"), stCidadaoNaoPossuiCpf: true, justificativaCidadaoNaoPossuiCpf: 99 }],
});

describe("ficha de Visita Domiciliar (LEDI) e domínios", () => {
  it("serializa e desserializa motivos e desfecho", () => {
    const d = desserializar(ESQ_VISITA_MASTER, serializarFichaVisitaDomiciliar(base(), agora)) as unknown as { visitasDomiciliares: { motivosVisita: (number | bigint)[]; desfecho: number | bigint }[] };
    expect(d.visitasDomiciliares[0].motivosVisita.map(Number)).toEqual([11, 29]);
    expect(Number(d.visitasDomiciliares[0].desfecho)).toBe(1);
  });
  it("recusa turno inválido, realizada sem motivo e CPF e CNS juntos", () => {
    const f = base(); const v = f.visitasDomiciliares[0];
    v.turno = 9; v.motivosVisita = []; v.cpfCidadao = "52998224725";
    const e = validarFichaVisitaDomiciliar(f, agora).join("|");
    expect(e).toMatch(/turno/); expect(e).toMatch(/motivo/); expect(e).toMatch(/não ambos/);
  });
  it("todo motivo do sistema tem código LEDI único e os domínios básicos estão corretos", () => {
    const cods = Object.keys(MOTIVOS_VISITA).map((k) => MOTIVO_VISITA_LEDI[k]);
    expect(cods.every(Boolean)).toBe(true);
    expect(new Set(cods).size).toBe(cods.length);
    expect(UF_DNE["52"]).toBe("10"); // Goiás
    expect(separarTipoLogradouro("RUA GOIAS")).toEqual({ dne: "081", nome: "GOIAS" });
    expect(separarTipoLogradouro("FAZENDA BOA VISTA")).toBeUndefined();
  });
});
