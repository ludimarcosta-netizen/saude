import { desc } from "drizzle-orm";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { envioIntegracao } from "@/db/schema";
import { rndsImunizacao } from "@/lib/integracoes/rnds/imunizacao";
import { modoAtual } from "@/lib/integracoes/tipos";
import { exigirSessao } from "@/server/auth";
import { exigir } from "@/server/rbac";

const outros: [string, string][] = [
  ["CADSUS / CNS", "Aguardando credencial do município"], ["e-SUS APS (CDS/LEDI)", "Pendente: ler especificação LEDI (pública)"],
  ["Hórus / BNDAF", "Aguardando credencial do município"], ["BPA / SIA", "Pendente: obter layout público"],
  ["SIGTAP", "Leitor pronto, carga pendente"], ["CNES", "Leitor provisório"],
];

export default async function Integracoes() {
  const s = await exigirSessao();
  exigir(s.perfil, "integracao:ver");
  const envios = await db.select().from(envioIntegracao).orderBy(desc(envioIntegracao.criadoEm)).limit(20);
  const itens: [string, string][] = [[rndsImunizacao.nome, `Parcial: bundle FHIR gerado (${rndsImunizacao.status})`], ...outros];
  return (
    <Shell titulo="Integrações MS">
      <p className="mb-4 text-muted">Modo atual: <b className="text-ink">{modoAtual()}</b>. Nenhuma troca real foi validada com o governo federal.</p>
      <Card className="mb-6"><ul className="divide-y divide-hairline">
        {itens.map(([n, t]) => <li key={n} className="flex justify-between py-3"><span className="font-medium">{n}</span><span className="text-[14px] text-muted">{t}</span></li>)}
      </ul></Card>
      <Card><h2 className="mb-3 text-[21px] font-semibold">Últimos envios</h2>
        {envios.length === 0 ? <p className="text-muted">Nenhum envio ainda.</p> : (
          <ul className="divide-y divide-hairline">{envios.map((e) => (
            <li key={e.id} className="flex justify-between py-2 text-[14px]"><span>{e.sistema} · {e.modo} · {e.status}</span>
              <span className="text-muted">{e.protocolo ?? e.erro ?? ""}</span></li>))}</ul>)}
      </Card>
    </Shell>
  );
}
