import { desc } from "drizzle-orm";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { envioIntegracao } from "@/db/schema";
import { modoAtual } from "@/lib/integracoes/tipos";
import { exigirSessao } from "@/server/auth";
import { exigir } from "@/server/rbac";

const integracoes: [string, string][] = [
  ["RNDS — RIA e Consulta Cidadão", "mTLS ICP-Brasil A1 + FHIR R4 (RIA HTTP 201 em homologação; GET Patient HTTP 200 em produção)"],
  ["e-SUS APS (CDS / LEDI 8.7.5)", "Serializador Thrift binário validado no PEC 5.6.8 local (7 tipos de fichas)"],
  ["BPA-C / BPA-I (SIA/SUS)", "Layout oficial 07/2026 validado no BPA Magnético 05.01; pendente fechamento de lote"],
  ["AIH / SISAIH01", "Layout 1.800 colunas validado na importação do SISAIH01 25.50; pendente 2 ajustes de consistência"],
  ["SIGTAP", "Leitor dirigido por layout oficial + carga ativa de procedimentos e CBOs"],
  ["CNES", "Importação via API aberta do Ministério da Saúde"],
  ["Hórus / BNAFAR", "Cliente JWT implementado (posição de estoque validada); entrada/dispensação dependem de chamado DATASUS"],
  ["CADSUS / SINAN", "Aguardando credenciamento municipal / layout oficial NINDIN"],
];

export default async function Integracoes() {
  const s = await exigirSessao();
  exigir(s.perfil, "integracao:ver");
  const envios = s.perfil === "ADMIN"
    ? await db.select().from(envioIntegracao).orderBy(desc(envioIntegracao.criadoEm)).limit(20)
    : [];
  return (
    <Shell titulo="Integrações MS">
      <p className="mb-4 text-muted">
        Modo atual: <b className="text-ink">{modoAtual()}</b>. Envios ao Ministério só ocorrem com configuração explícita.
      </p>
      <Card className="mb-6">
        <ul className="divide-y divide-hairline">
          {integracoes.map(([n, t]) => (
            <li key={n} className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
              <span className="font-medium">{n}</span>
              <span className="text-[13px] text-muted">{t}</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-3 text-[21px] font-semibold">Últimos envios</h2>
        {s.perfil !== "ADMIN" ? (
          <p className="text-muted">Trilha detalhada de envios restrita ao perfil administrador.</p>
        ) : envios.length === 0 ? (
          <p className="text-muted">Nenhum envio ainda.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {envios.map((e) => (
              <li key={e.id} className="flex justify-between py-2 text-[14px]">
                <span>{e.sistema} · {e.modo} · {e.status}</span>
                <span className="text-muted">{e.protocolo ?? e.erro ?? ""}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Shell>
  );
}
