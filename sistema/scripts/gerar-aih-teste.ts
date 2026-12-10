/** Gera um arquivo SISAIH01 de teste (dados fictícios) para validar a importação no programa oficial. */
import { writeFileSync } from "node:fs";
import { gerarArquivoAih, gerarRegistroAih } from "../src/lib/integracoes/aih/sisaih01";

const cns = (b13: string) => { for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0); for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; } throw new Error("x"); };
/** Dígito verificador da AIH: módulo 11 dos 12 primeiros dígitos (10 vira 0), descoberto pela consistência do SISAIH01 oficial. */
const aih = (b12: string) => b12 + String(Number(b12) % 11 === 10 ? 0 : Number(b12) % 11);
const reg = gerarRegistroAih({
  NU_LOTE: 1, QT_LOTE: 1, APRES_LOTE: "202612", SEQ_LOTE: 1, ORG_EMIS_AIH: "M520547001", CNES_HOSP: "2438410", MUN_HOSP: "520547",
  NU_AIH: aih("522610000002"), IDENT_AIH: "01", ESPEC_AIH: "03", MOD_INTERN: "02", DT_EMISSAO: "20261101", DT_INTERN: "20261102", DT_SAIDA: "20261105",
  PROC_SOLICITADO: "0303010010", ST_MUDAPROC: "2", PROC_REALIZADO: "0303010010", CAR_INTERN: "02", MOT_SAIDA: "12",
  IDENT_MED_SOL: "2", DOC_MED_SOL: cns("8980333000001"), IDENT_MED_RESP: "2", DOC_MED_RESP: cns("8980333000011"),
  IDENT_DIRCLINICO: "2", DOC_DIRCLINICO: "209803330000405", IDENT_AUTORIZ: "2", DOC_AUTORIZ: cns("8980333000021"),
  DIAG_PRIN: "J189", NM_PACIENTE: "PACIENTE DE TESTE", DT_NASC_PAC: "19700101", SEXO_PAC: "M", RACA_COR: "03", NM_MAE_PAC: "MAE DE TESTE", NM_RESP_PAC: "RESPONSAVEL TESTE",
  TP_DOC_PAC: "5", NU_CPF_PAC: "11144477735", PACIENTE_TEL_DDD: "62", PACIENTE_TEL_NUM: "991234567", ETNIA_INDIGENA: "0000", NU_CNS: cns("8980444000002"), NAC_PAC: "010", TP_LOGRADOURO: "081", LOGR_PAC: "RUA DAS FLORES", NU_END_PAC: "10",
  BAIRRO_PAC: "CENTRO", COD_MUN_END_PAC: "520547", UF_PAC: "GO", CEP_PAC: "75828000", NU_PRONTUARIO: "123456", IN_PROF_1: "2", IDENT_PROF_1: cns("8980333000031"), CBO_PROF_1: "225125", IN_EQUIPE_1: "0", IN_SERVICO_1: "5", IDENT_SERVICO_1: "2438410", IN_EXECUTOR_1: "5", IDENT_EXECUTOR_1: "2438410", COD_PROCED_1: "0303010010", QTD_PROCED_1: 1,
});
writeFileSync(process.argv[2], gerarArquivoAih([reg]), "ascii");
console.log("gerado", process.argv[2]);
