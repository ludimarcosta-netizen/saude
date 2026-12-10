// Consulta um Patient na RNDS (somente leitura).
// Uso: NODE_OPTIONS=--openssl-legacy-provider npx tsx scripts/rnds-consultar.ts <homologacao|producao> <CNS ou CPF do paciente> <CNS do profissional vinculado ao solicitante>
// Em produção o cabeçalho Authorization deve ser o CNS de um profissional/gestor vinculado ao solicitante do certificado.
import "./env";
import { consultarPaciente } from "../src/lib/integracoes/rnds/consulta";

const [modo, paciente, profissional] = process.argv.slice(2);
if ((modo !== "homologacao" && modo !== "producao") || !paciente || !profissional) throw new Error("uso: <homologacao|producao> <paciente> <cns profissional>");
consultarPaciente(modo, paciente, profissional)
  .then((p) => console.log(p ? { modo, nascimento: p.nascimento, sexo: p.sexo, cns: p.cns.length, cpf: !!p.cpf } : { modo, encontrado: false }))
  .catch((e: Error) => { console.error(e.message); process.exit(1); });
