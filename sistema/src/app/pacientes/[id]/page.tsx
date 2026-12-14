import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Acao, Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { cidadao, envioIntegracao, etnia, vacinacao } from "@/db/schema";
import { exigirSessao } from "@/server/auth";
import { exigir, pode } from "@/server/rbac";
import { excluir } from "../actions";
import { historico } from "@/server/prontuario";
import { comoAtor } from "@/server/auth";
import { familiaDoCidadao } from "@/server/territorio";
import { FormDomicilio } from "../../territorio/Formularios";
import { prontoAtendimentoDoCidadao } from "@/server/pronto-atendimento";
import { MOTIVOS_VISITA, visitasDoCidadao } from "@/server/visita";
import { planosOdontoDoCidadao } from "@/server/odonto";
import { cuidadoAcao, situacaoProblema, concluirProcedimentoOdonto, darDose, suspender } from "../actions";
import { receitasDoCidadao } from "@/server/receita";
import { problemasDoCidadao } from "@/server/problema";
import { acompanhamentosDoCidadao, planosDoCidadao } from "@/server/cuidado";
import { avisosDoPaciente } from "@/server/avisos";
import { protocolosDeRisco } from "@/server/triagem";
import { hoje as hojeBrasilia } from "@/server/estoque";
import { consumoAlimentarDoCidadao } from "@/server/consumo-alimentar";
import { FAIXAS, faixaPorIdade } from "@/lib/integracoes/esus/consumo-alimentar";
import { laudosApacDoCidadao } from "@/server/laudo-apac";
import { dominiosPessoais, numerosDeProntuario } from "@/server/cidadao";
import { catalogosVacina } from "@/server/vacinacao";
import { CRITERIOS_BUCAL, riscosBucaisDoCidadao } from "@/server/risco-bucal";
import { atestadosDoCidadao, ROTULO_ATESTADO } from "@/server/atestado";
import { imc, triagensDoCidadao } from "@/server/triagem";
import { anexosDoCidadao } from "@/server/anexo";
import { FormDadosPessoais, FormFoto, FormAlergias, FormBloqueioCadastro, FormProntuario, FormConsumoAlimentar, FormLaudoApac, FormPlanoCuidados, FormRiscoBucal, FormProblema, FormAtestado, FormAnexo, FormAtendimento, FormContato, FormDente, FormMedicacao, FormPlanoOdonto, FormProcedimento, FormReceita, FormRegistroEnfermagem, FormTriagem, FormVisita, FormVacina } from "../Formularios";

export default async function Paciente({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "cidadao:ler");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [p] = await db.select().from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
  if (!p) notFound();
  const verVacinas = pode(s.perfil, "prontuario:ler") || pode(s.perfil, "vacina:registrar");
  const doses = verVacinas
    ? await db
        .select({ d: vacinacao, status: envioIntegracao.status, protocolo: envioIntegracao.protocolo })
        .from(vacinacao)
        .leftJoin(envioIntegracao, sql`${envioIntegracao.referencia} = ${vacinacao.id}::text`)
        .where(and(eq(vacinacao.cidadaoId, id), isNull(vacinacao.excluidoEm)))
        .orderBy(desc(vacinacao.aplicadaEm))
    : null;
  const medidas = pode(s.perfil, "prontuario:ler") ? await triagensDoCidadao(db, comoAtor(s), id) : null;
  const familiaP = pode(s.perfil, "cidadao:ler") ? await familiaDoCidadao(db, comoAtor(s), id) : null;
  const anexos = pode(s.perfil, "prontuario:ler") ? await anexosDoCidadao(db, comoAtor(s), id) : null;
  const pa = pode(s.perfil, "prontuario:ler") ? await prontoAtendimentoDoCidadao(db, comoAtor(s), id) : null;
  const visitas = pode(s.perfil, "prontuario:ler") ? await visitasDoCidadao(db, comoAtor(s), id) : null;
  const produtosReceita = pode(s.perfil, "prontuario:escrever") ? await (await import("@/server/receita")).nomesDeProdutos(db, comoAtor(s)) : [];
  const planos = pode(s.perfil, "prontuario:ler") ? await planosOdontoDoCidadao(db, comoAtor(s), id) : null;
  const receitas = pode(s.perfil, "prontuario:ler") ? await receitasDoCidadao(db, comoAtor(s), id) : null;
  const problemas = pode(s.perfil, "prontuario:ler") ? await problemasDoCidadao(db, comoAtor(s), id) : null;
  const riscosBucais = pode(s.perfil, "prontuario:ler") ? await riscosBucaisDoCidadao(db, comoAtor(s), id) : null;
  const planosCuid = pode(s.perfil, "prontuario:ler") ? await planosDoCidadao(db, comoAtor(s), id) : null;
  const laudosApac = pode(s.perfil, "prontuario:ler") ? await laudosApacDoCidadao(db, comoAtor(s), id) : null;
  const consumos = pode(s.perfil, "prontuario:ler") ? await consumoAlimentarDoCidadao(db, comoAtor(s), id) : null;
  const hojePac = hojeBrasilia();
  const faixaConsumo = faixaPorIdade(p.nascimento, hojePac);
  const acomps = pode(s.perfil, "prontuario:ler") ? await acompanhamentosDoCidadao(db, comoAtor(s), id) : null;
  const atestados = pode(s.perfil, "prontuario:ler") ? await atestadosDoCidadao(db, comoAtor(s), id) : null;
  const atend = pode(s.perfil, "prontuario:ler") ? await historico(db, comoAtor(s), id) : null;
  const protocolos = pode(s.perfil, "prontuario:escrever") ? (await protocolosDeRisco(db, comoAtor(s))).map((x) => ({ codigo: x.codigo, nome: x.nome, cores: { EMERGENCIA: x.vermelho, MUITO_URGENTE: x.laranja, URGENTE: x.amarelo, POUCO_URGENTE: x.verde, NORMAL: x.azul } })) : [];
  const numerosProntuario = await numerosDeProntuario(db, comoAtor(s), p.id);
  const doms = pode(s.perfil, "cidadao:escrever") ? await dominiosPessoais(db, comoAtor(s)) : null;
  const catalogosVac = pode(s.perfil, "vacina:registrar") ? await catalogosVacina(db, comoAtor(s), hojeBrasilia()) : null;
  const etnias = pode(s.perfil, "cidadao:escrever") ? await db.select({ codigo: etnia.codigo, nome: etnia.nome }).from(etnia).orderBy(etnia.nome) : []; // catálogo (405) para quem edita o cadastro
  const avisos = p.ativo && pode(s.perfil, "prontuario:ler") ? await avisosDoPaciente(db, comoAtor(s), id) : [];
  return (
    <Shell titulo={p.nome}>
      {avisos.length > 0 && (
        <section role="region" aria-label="Avisos do paciente" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-[14px]">
          <h2 className="mb-1 text-[15px] font-semibold">Avisos</h2>
          <ul className="list-disc space-y-0.5 pl-5">{avisos.map((a) => <li key={a.texto} className={a.gravidade === "ALERTA" ? "font-medium text-bad" : ""}>{a.texto}</li>)}</ul>
        </section>)}
      <Card className="mb-6">
        <dl className="grid gap-2 text-[15px] sm:grid-cols-2">
          <div><dt className="text-muted">Nascimento</dt><dd>{p.nascimento}</dd></div>
          <div><dt className="text-muted">Mãe</dt><dd>{p.nomeMae ?? "—"}</dd></div>
          <div><dt className="text-muted">CNS</dt><dd>{p.cns ?? "—"}</dd></div>
          <div><dt className="text-muted">CPF</dt><dd>{p.cpf ?? "—"}</dd></div>
          <div><dt className="text-muted">Telefone</dt><dd>{p.telefone ?? "—"}</dd></div>
          <div><dt className="text-muted">Nº do prontuário</dt><dd>{numerosProntuario.length ? numerosProntuario.map((n) => `${n.numero} (${n.unidade})`).join(" · ") : "—"}</dd></div>
          {familiaP && <div className="sm:col-span-2"><dt className="text-muted">Família{familiaP.f.numero ? ` (prontuário ${familiaP.f.numero})` : ""}</dt><dd>{familiaP.membros.map((m) => m.id === p.id ? <b key={m.id}>{m.nome}</b> : <a key={m.id} href={`/pacientes/${m.id}`} className="text-accent">{m.nome}</a>).flatMap((x, i) => (i ? [", ", x] : [x]))}</dd></div>}
          <div><dt className="text-muted">Endereço</dt><dd>{[p.logradouro && `${p.logradouro}${p.numero ? `, ${p.numero}` : ""}`, p.complemento, p.bairro, p.cep].filter(Boolean).join(" · ") || "—"}</dd></div>
        </dl>
        {p.fotoCaminho && (
          // foto de rota autenticada: next/image não otimiza
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/pacientes/foto/${p.id}`} alt={`Foto de ${p.nome}`} className="mt-3 h-28 w-28 rounded-xl object-cover" />)}
        {pode(s.perfil, "cidadao:escrever") && <FormFoto cidadaoId={p.id} tem={!!p.fotoCaminho} />}
        {doms && <FormDadosPessoais id={p.id} doms={doms} d={{ rg: p.rg, rgOrgaoEmissor: p.rgOrgaoEmissor, rgUf: p.rgUf, rgEmissaoEm: p.rgEmissaoEm, pis: p.pis, dnv: p.dnv, estadoCivil: p.estadoCivil, situacaoFamiliar: p.situacaoFamiliar, grauInstrucao: p.grauInstrucao, religiao: p.religiao, ocupacaoCbo: p.ocupacaoCbo }} />}
        {pode(s.perfil, "cidadao:escrever") && <FormBloqueioCadastro cidadaoId={p.id} tipoAtual={p.bloqueioTipo} obsAtual={p.bloqueioObs} />}
        {pode(s.perfil, "prontuario:escrever") && <FormAlergias cidadaoId={p.id} medicamentos={p.alergiaMedicamentos} alimentos={p.alergiaAlimentos} outros={p.alergiaOutros} />}
        {pode(s.perfil, "cidadao:escrever") && <FormProntuario cidadaoId={p.id} atual={numerosProntuario.find((n) => n.estabelecimentoId === s.estabelecimentoId)?.numero ?? null} />}
        {p.ativo && <p className="mt-3 text-[14px]"><a className="text-accent" target="_blank" rel="noreferrer" href={`/imprimir/cartao/${p.id}`}>Imprimir cartão de identificação</a>{p.sexo === "F" && pode(s.perfil, "prontuario:escrever") && <> · <a className="text-accent" target="_blank" rel="noreferrer" href={`/imprimir/citopatologico/${p.id}`}>Requisição de exame citopatológico</a></>}</p>}
        {familiaP && pode(s.perfil, "cidadao:escrever") && familiaP.dom.estabelecimentoId === s.estabelecimentoId && (
          <details className="mt-4"><summary className="cursor-pointer text-[15px] text-accent">Dados do domicílio (microárea, imóvel e moradia)</summary><div className="mt-3"><FormDomicilio dom={familiaP.dom} /></div></details>
        )}
        {familiaP && pode(s.perfil, "cidadao:escrever") && familiaP.dom.estabelecimentoId !== s.estabelecimentoId && <p className="mt-4 text-[13px] text-muted">O domicílio desta família é acompanhado por outra unidade; só ela edita microárea, imóvel e moradia.</p>}
        {pode(s.perfil, "cidadao:escrever") && (
          <details className="mt-4"><summary className="cursor-pointer text-[15px] text-accent">Editar contato e endereço</summary><div className="mt-3"><FormContato id={p.id} c={p} etnias={etnias} /></div></details>)}
        {pode(s.perfil, "cidadao:excluir") && (
          <form action={excluir} className="mt-4"><input type="hidden" name="id" value={p.id} />
            <button className="text-[14px] text-bad hover:underline">Inativar cadastro (exclusão lógica)</button></form>)}
      </Card>
      {doses && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Vacinação</h2>
          {doses.length === 0 ? <p className="text-muted">Nenhuma dose registrada.</p> : (
            <ul className="divide-y divide-hairline">
              {doses.map(({ d, status, protocolo }) => (
                <li key={d.id} className="flex justify-between py-2 text-[15px]">
                  <span>{d.imunobiologico} · dose {d.dose} · lote {d.lote} · {d.aplicadaEm}{d.proximaDose ? ` · próxima dose ${d.proximaDose.split("-").reverse().join("/")}` : ""}</span>
                  <span className="text-muted">RNDS: {status ?? "—"}{protocolo ? ` (${protocolo})` : ""}</span></li>))}
            </ul>)}
        </Card>)}
      {medidas && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Sinais vitais e medidas</h2>
          {medidas.length === 0 ? <p className="text-muted">Nenhuma medida registrada.</p> : (
            <ul className="divide-y divide-hairline">
              {medidas.map((t) => {
                const itens = [t.pesoKg && `${Number(t.pesoKg)} kg`, t.alturaCm && `${Number(t.alturaCm)} cm`, imc(t.pesoKg, t.alturaCm) && `IMC ${imc(t.pesoKg, t.alturaCm)}`, t.paSistolica && `PA ${t.paSistolica}/${t.paDiastolica}`, t.temperaturaC && `${Number(t.temperaturaC)} °C`, t.frequenciaCardiaca && `FC ${t.frequenciaCardiaca}`, t.frequenciaRespiratoria && `FR ${t.frequenciaRespiratoria}`, t.saturacaoO2 && `SpO₂ ${t.saturacaoO2}%`, t.glicemia && `Glicemia ${t.glicemia}`, t.cinturaCm && `Cintura ${Number(t.cinturaCm)} cm`, t.quadrilCm && `Quadril ${Number(t.quadrilCm)} cm`, t.reguaDor !== null && `Dor ${t.reguaDor}/10`, t.risco && `Risco ${t.risco.replaceAll("_", " ").toLowerCase()}`].filter(Boolean);
                return <li key={t.id} className="py-2 text-[15px]"><span className="text-[13px] text-muted">{t.medidaEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span><p>{itens.join(" · ")}</p></li>;
              })}
            </ul>)}
        </Card>)}
      {pa && (pa.medicacoes.length > 0 || pa.registros.length > 0) && (
        <Card className="mb-6">
          <div className="mb-3 flex items-baseline justify-between"><h2 className="text-[21px] font-semibold">Pronto-atendimento: medicação e enfermagem</h2>{pa.registros.length > 0 && <a href={`/imprimir/evolucao-enfermagem/${p.id}`} target="_blank" className="text-[14px] text-accent">Imprimir evolução de enfermagem</a>}</div>
          <ul className="divide-y divide-hairline">
            {pa.medicacoes.map(({ m, doses }) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2 text-[15px]">
                <span><b>{m.medicamento}</b> — {m.posologia}{m.via ? ` (${m.via})` : ""} <span className="text-muted">· {m.status.toLowerCase()} · {doses.length} dose(s){doses[0] ? `, última ${doses[0].administradaEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""}</span></span>
                {m.status === "ATIVA" && (pode(s.perfil, "dose:administrar") || pode(s.perfil, "prescricao:escrever")) && (
                  <span className="flex gap-2">
                    {pode(s.perfil, "dose:administrar") && <form action={darDose}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="cidadaoId" value={p.id} /><button className="rounded-full bg-black/[.06] px-3 py-1 text-[13px]">Dar dose</button></form>}
                    {pode(s.perfil, "prescricao:escrever") && <form action={suspender}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="cidadaoId" value={p.id} /><button className="rounded-full bg-black/[.06] px-3 py-1 text-[13px]">Suspender</button></form>}
                  </span>)}
              </li>))}
            {pa.registros.map((r) => (
              <li key={r.id} className="py-2 text-[15px]"><span className="text-[13px] text-muted">{r.registradoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span><p className="whitespace-pre-line">{r.texto}</p></li>))}
          </ul>
        </Card>)}
      {visitas && visitas.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Visitas domiciliares</h2>
          <ul className="divide-y divide-hairline">
            {visitas.map((v) => (
              <li key={v.id} className="py-2 text-[15px]">
                <span className="text-[13px] text-muted">{v.dataVisita} · {["", "realizada", "recusada", "ausente"][v.desfecho]}</span>
                <p>{v.motivos.map((m) => MOTIVOS_VISITA[m as keyof typeof MOTIVOS_VISITA] ?? m).join(" · ") || "—"}{v.observacao ? ` — ${v.observacao}` : ""}</p>
              </li>))}
          </ul>
        </Card>)}
      {planos && planos.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Plano de tratamento odontológico</h2>
          <ul className="divide-y divide-hairline">
            {planos.map(({ p: pl, itens, dentes }) => (
              <li key={pl.id} className="space-y-1 py-3 text-[15px]">
                <div className="text-[13px] text-muted">Início {pl.inicio} · {pl.situacao.replace("_", " ").toLowerCase()}</div>
                {dentes.length > 0 && (
                  <div className="text-[13px] text-muted">
                    {([["ausente", "ausentes"], ["extraido", "extraídos"], ["extracaoPrevista", "extração prevista"], ["raioX", "com raio-X"], ["sulcoPigmentado", "sulco pigmentado"]] as const).map(([k, rot]) => { const l = dentes.filter((d) => d[k]).map((d) => d.dente); return l.length ? <div key={k}>Dentes {rot}: {l.join(", ")}</div> : null; })}
                  </div>)}
                {itens.map((i) => (
                  <div key={i.id} className="flex items-center justify-between gap-3">
                    <span>{i.procedimento}{i.dente ? ` · dente ${i.dente}` : ""}{i.face ? ` ${i.face}` : ""}{i.sextante ? ` · sextante ${i.sextante}` : ""}{i.dataPrevista ? ` · previsto ${i.dataPrevista}` : ""} <span className="text-muted">({i.situacao.replace("_", " ").toLowerCase()})</span></span>
                    {(i.situacao === "PREVISTO" || i.situacao === "EM_ANDAMENTO") && pode(s.perfil, "prontuario:escrever") && (
                      <form action={concluirProcedimentoOdonto}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="cidadaoId" value={p.id} /><button className="rounded-full bg-black/[.06] px-3 py-1 text-[13px]">Concluir</button></form>)}
                  </div>))}
              </li>))}
          </ul>
        </Card>)}
      {receitas && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Receitas</h2>
          {receitas.length === 0 ? <p className="text-muted">Nenhuma receita emitida.</p> : (
            <ul className="divide-y divide-hairline">
              {receitas.map(({ r, itens }) => (
                <li key={r.id} className="space-y-1 py-3 text-[15px]">
                  <div className="flex justify-between text-[13px] text-muted"><span>{r.emitidaEm} · válida por {r.validadeDias} dias{r.usoContinuo ? " · uso contínuo" : ""}</span><a href={`/imprimir/receita/${r.id}`} target="_blank" className="text-accent">Imprimir</a></div>
                  {itens.map((i) => <p key={i.id}><b>{i.medicamento}</b>{i.concentracao ? ` ${i.concentracao}` : ""} — {i.posologia}{i.viaAdministracao ? ` · via ${i.viaAdministracao.toLowerCase()}` : ""}{i.frequenciaDuracao ? ` · ${i.frequenciaDuracao}` : ""} <span className="text-muted">(qtd. {i.quantidade})</span></p>)}
                </li>))}
            </ul>)}
        </Card>)}
      {problemas && problemas.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Problemas e condições</h2>
          <ul className="divide-y divide-hairline">
            {problemas.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[15px]">
                <span><b>{x.descricao}</b>{x.cid10 ? ` · ${x.cid10}` : ""}{x.ciap ? ` · CIAP ${x.ciap}` : ""} <span className={x.situacao === "ATIVO" ? "text-bad" : "text-muted"}>· {x.situacao.toLowerCase()}</span>{x.inicioEm ? <span className="text-muted"> · desde {x.inicioEm.split("-").reverse().join("/")}</span> : null}</span>
                {pode(s.perfil, "prontuario:escrever") && (
                  <form action={situacaoProblema} className="flex gap-2 text-[13px]"><input type="hidden" name="id" value={x.id} /><input type="hidden" name="cidadaoId" value={p.id} />
                    {(["ATIVO", "LATENTE", "RESOLVIDO"] as const).filter((st) => st !== x.situacao).map((st) => <button key={st} name="situacao" value={st} className="rounded-full bg-black/[.06] px-3 py-1">{st.toLowerCase()}</button>)}</form>)}
              </li>))}
          </ul>
        </Card>)}
      {((planosCuid && planosCuid.length > 0) || (acomps && acomps.length > 0)) && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Plano de cuidados e acompanhamentos</h2>
          <ul className="divide-y divide-hairline text-[15px]">
            {(acomps ?? []).map((a) => <li key={a.id} className="flex items-center justify-between py-2"><span>Puericultura · desde {a.inicioEm.split("-").reverse().join("/")}{a.fimEm ? ` até ${a.fimEm.split("-").reverse().join("/")}` : " · em aberto"}</span>
              {!a.fimEm && pode(s.perfil, "prontuario:escrever") && <form action={cuidadoAcao}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="cidadaoId" value={p.id} /><button name="acao" value="ENCERRAR_ACOMP" className="text-[13px] text-bad">Encerrar</button></form>}</li>)}
            {(planosCuid ?? []).map((x) => <li key={x.id} className="flex items-center justify-between py-2"><span>Plano de cuidados{x.tipo ? ` (${x.tipo})` : ""} · {x.inicioEm.split("-").reverse().join("/")}{x.fimEm ? ` a ${x.fimEm.split("-").reverse().join("/")}` : " · em aberto"}{x.consideracoes ? <span className="text-muted"> — {x.consideracoes}</span> : null}</span>
              {!x.fimEm && pode(s.perfil, "prontuario:escrever") && <form action={cuidadoAcao}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="cidadaoId" value={p.id} /><button name="acao" value="ENCERRAR_PLANO" className="text-[13px] text-bad">Encerrar</button></form>}</li>)}
          </ul>
        </Card>)}
      {riscosBucais && riscosBucais.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Risco em saúde bucal</h2>
          <ul className="divide-y divide-hairline text-[15px]">{riscosBucais.slice(0, 5).map((x) => <li key={x.id} className="py-2">{x.criadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} · <b className={x.risco === "ALTO" ? "text-bad" : ""}>{x.risco === "MEDIO" ? "médio" : x.risco.toLowerCase()}</b> · {x.pontos} pontos</li>)}</ul>
        </Card>)}
      {atestados && atestados.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Atestados e declarações</h2>
          <ul className="divide-y divide-hairline">
            {atestados.map((a) => (
              <li key={a.id} className="flex justify-between py-2 text-[15px]"><span>{ROTULO_ATESTADO[a.tipo as keyof typeof ROTULO_ATESTADO] ?? a.tipo}{a.dias ? ` · ${a.dias} dia(s)` : ""} <span className="text-muted">· {a.dataInicial.split("-").reverse().join("/")}</span></span><a href={`/imprimir/atestado/${a.id}`} target="_blank" className="text-accent">Imprimir</a></li>))}
          </ul>
        </Card>)}
      {atend && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Atendimentos</h2>
          {atend.length === 0 ? <p className="text-muted">Nenhum atendimento registrado.</p> : (
            <ul className="divide-y divide-hairline">
              {atend.map(({ a, profissional }) => (
                <li key={a.id} className="space-y-1 py-3 text-[15px]">
                  <div className="flex justify-between text-[13px] text-muted"><span>{a.criadoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · {profissional}{a.cid10 ? ` · ${a.cid10}` : ""}</span><span>{a.status}</span></div>
                  {([["S", a.subjetivo], ["O", a.objetivo], ["A", a.avaliacao], ["P", a.plano]] as const).filter(([, t]) => t).map(([k, t]) => (
                    <p key={k}><b className="mr-2 text-muted">{k}</b>{t}</p>))}
                </li>))}
            </ul>)}
        </Card>)}
      {pode(s.perfil, "prontuario:escrever") && (<Acao titulo="Novo atendimento" aberto><FormAtendimento cidadaoId={p.id} /></Acao>)}
      {anexos && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Documentos anexados</h2>
          {anexos.length === 0 ? <p className="text-muted">Nenhum documento anexado.</p> : (
            <ul className="divide-y divide-hairline">
              {anexos.map((a) => (
                <li key={a.id} className="py-2 text-[15px]">
                  <a href={`/pacientes/anexo/${a.id}`} target="_blank" rel="noreferrer" className="text-accent">{a.nome}</a>
                  <span className="text-muted"> · {a.criadoEm.toISOString().slice(0, 10)} · {Math.max(1, Math.round(a.tamanho / 1024))} KB{a.restrito ? " · restrito" : ""}{a.descricao ? ` · ${a.descricao}` : ""}</span>
                </li>))}
            </ul>)}
          {pode(s.perfil, "prontuario:escrever") && <div className="mt-4"><FormAnexo cidadaoId={p.id} /></div>}
        </Card>)}
      {pode(s.perfil, "prontuario:ler") && <p className="mb-3 text-[14px]"><a className="text-accent" href={`/pacientes/${p.id}/curvas`}>Curvas de crescimento (peso, estatura e IMC)</a></p>}
      {pode(s.perfil, "prontuario:escrever") && (<Acao titulo="Registrar medidas" id="medidas"><FormTriagem cidadaoId={p.id} protocolos={protocolos} /></Acao>)}
      {pode(s.perfil, "evolucao:escrever") && (<Acao titulo="Registrar procedimento realizado"><FormProcedimento cidadaoId={p.id} /></Acao>)}
      {pode(s.perfil, "evolucao:escrever") && (<Acao titulo="Registro de enfermagem"><FormRegistroEnfermagem cidadaoId={p.id} /></Acao>)}
      {pode(s.perfil, "prescricao:escrever") && (<Acao titulo="Prescrever medicação (pronto-atendimento)"><FormMedicacao cidadaoId={p.id} /></Acao>)}
      {pode(s.perfil, "prontuario:escrever") && (<Acao titulo="Registrar visita domiciliar"><FormVisita cidadaoId={p.id} motivos={Object.entries(MOTIVOS_VISITA)} /></Acao>)}
      {pode(s.perfil, "prontuario:escrever") && (<Acao titulo="Plano de tratamento odontológico"><FormPlanoOdonto cidadaoId={p.id} /></Acao>)}
      {pode(s.perfil, "prontuario:escrever") && planos && planos.some((x) => x.p.estabelecimentoId === s.estabelecimentoId) && (<Acao titulo="Odontograma (marcar dente)"><FormDente cidadaoId={p.id} planos={planos.filter((x) => x.p.estabelecimentoId === s.estabelecimentoId).map((x) => ({ id: x.p.id, rotulo: `Início ${x.p.inicio}` }))} /></Acao>)}
      {pode(s.perfil, "prontuario:escrever") && p.ativo && (<Acao titulo={`Marcadores de consumo alimentar (${FAIXAS[faixaConsumo]})`}><FormConsumoAlimentar cidadaoId={p.id} faixa={faixaConsumo} hoje={hojePac} />
        {consumos && consumos.length > 0 && (<ul className="mt-4 divide-y divide-hairline text-[14px]">{consumos.map((c) => <li key={c.id} className="py-2">{c.data.split("-").reverse().join("/")} · {FAIXAS[c.faixa as keyof typeof FAIXAS]}</li>)}</ul>)}</Acao>)}
      {pode(s.perfil, "prontuario:escrever") && (<Acao titulo="Laudo para solicitação de APAC"><FormLaudoApac cidadaoId={p.id} />
        {laudosApac && laudosApac.length > 0 && (<ul className="mt-4 divide-y divide-hairline text-[14px]">{laudosApac.map((l) => <li key={l.id} className="flex justify-between py-2"><span>{l.criadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} · {l.procedimentoPrincipal}{l.secundarios.length ? ` + ${l.secundarios.length}` : ""}</span><a className="text-accent" target="_blank" href={`/imprimir/laudo-apac/${l.id}`}>Imprimir</a></li>)}</ul>)}</Acao>)}
      {pode(s.perfil, "prontuario:escrever") && (<Acao titulo="Plano de cuidados"><FormPlanoCuidados cidadaoId={p.id} /></Acao>)}
      {pode(s.perfil, "prontuario:escrever") && !(acomps ?? []).some((a) => !a.fimEm) && (<Acao titulo="Iniciar acompanhamento de puericultura"><form action={cuidadoAcao}><input type="hidden" name="cidadaoId" value={p.id} /><button name="acao" value="INICIAR_PUERICULTURA" className="rounded-full bg-accent px-5 py-2.5 text-[15px] text-white">Iniciar puericultura</button></form></Acao>)}
      {pode(s.perfil, "prontuario:escrever") && (<Acao titulo="Estratificação de risco em saúde bucal"><FormRiscoBucal cidadaoId={p.id} criterios={CRITERIOS_BUCAL} /></Acao>)}
      {pode(s.perfil, "prontuario:escrever") && (<Acao titulo="Registrar problema ou condição"><FormProblema cidadaoId={p.id} /></Acao>)}
      {pode(s.perfil, "prontuario:escrever") && (<Acao titulo="Emitir atestado ou declaração"><FormAtestado cidadaoId={p.id} /></Acao>)}
      {pode(s.perfil, "prescricao:escrever") && (<Acao titulo="Nova receita"><FormReceita cidadaoId={p.id} produtos={produtosReceita} /></Acao>)}
      {pode(s.perfil, "vacina:registrar") && (<Acao titulo="Registrar dose" className=""><FormVacina cidadaoId={p.id} cat={catalogosVac!} /></Acao>)}
    </Shell>
  );
}
