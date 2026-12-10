/** Gera AIH de teste com todos os dígitos verificadores 0-9 para várias bases, para descobrir a regra do DV na consistência do SISAIH01 oficial. */
import { writeFileSync } from "node:fs";
import { gerarArquivoAih, gerarRegistroAih } from "../src/lib/integracoes/aih/sisaih01";

const cns = (b13: string) => { for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0); for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; } throw new Error("x"); };
const regs: string[] = [];
let seq = 0;
for (let base = 1; base <= 10; base++) for (let dv = 0; dv < 10; dv++) {
  seq++;
  regs.push(gerarRegistroAih({
    NU_LOTE: 2, QT_LOTE: 100, APRES_LOTE: "202612", SEQ_LOTE: seq, ORG_EMIS_AIH: "M520547001", CNES_HOSP: "2438410", MUN_HOSP: "520547",
    NU_AIH: `52261${String(base).padStart(7, "0")}${dv}`, IDENT_AIH: "01", ESPEC_AIH: "03", MOD_INTERN: "02", DT_EMISSAO: "20261101", DT_INTERN: "20261102", DT_SAIDA: "20261105",
    PROC_SOLICITADO: "0303010010", ST_MUDAPROC: "2", PROC_REALIZADO: "0303010010", CAR_INTERN: "02", MOT_SAIDA: "12",
    IDENT_MED_SOL: "2", DOC_MED_SOL: cns("8980333000001"), IDENT_MED_RESP: "2", DOC_MED_RESP: cns("8980333000001"),
    IDENT_DIRCLINICO: "1", DOC_DIRCLINICO: "52998224725", IDENT_AUTORIZ: "2", DOC_AUTORIZ: cns("8980333000001"),
    DIAG_PRIN: "J189", NM_PACIENTE: "PACIENTE DE TESTE", DT_NASC_PAC: "19700101", SEXO_PAC: "M", RACA_COR: "03", NM_MAE_PAC: "MAE DE TESTE", NM_RESP_PAC: "RESPONSAVEL TESTE",
    TP_DOC_PAC: "2", ETNIA_INDIGENA: "0000", NU_CNS: cns("8980444000002"), NAC_PAC: "010", TP_LOGRADOURO: "081", LOGR_PAC: "RUA DAS FLORES", NU_END_PAC: "10",
    BAIRRO_PAC: "CENTRO", COD_MUN_END_PAC: "520547", UF_PAC: "GO", CEP_PAC: "75000000", NU_PRONTUARIO: "123456", COD_PROCED_1: "0303010010", QTD_PROCED_1: 1,
  }));
}
writeFileSync(process.argv[2], gerarArquivoAih(regs), "ascii");
console.log("gerado", regs.length);
