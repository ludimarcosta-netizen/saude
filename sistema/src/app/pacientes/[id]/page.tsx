import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Acao, Card, Shell } from "@/components/Shell";
import { Abas, type AbaItem } from "@/components/ui/Abas";
import { AlertBanner, Badge, btnSm } from "@/components/ui/primitives";
import { db } from "@/db/client";
import { cidadao, envioIntegracao, etnia, vacinacao } from "@/db/schema";
import { formatarDataBr, formatarDataHoraBr, hojeNoFuso } from "@/lib/domain/data-hora";
import { FAIXAS, faixaPorIdade } from "@/lib/integracoes/esus/consumo-alimentar";
import { anexosDoCidadao } from "@/server/anexo";
import { atestadosDoCidadao, ROTULO_ATESTADO } from "@/server/atestado";
import { comoAtor, exigirSessao } from "@/server/auth";
import { avisosDoPaciente } from "@/server/avisos";
import { dominiosPessoais, numerosDeProntuario } from "@/server/cidadao";
import { consumoAlimentarDoCidadao } from "@/server/consumo-alimentar";
import { acompanhamentosDoCidadao, planosDoCidadao } from "@/server/cuidado";
import { laudosApacDoCidadao } from "@/server/laudo-apac";
import { examesDoCidadao } from "@/server/laboratorio";
import { obterConfigMunicipio } from "@/server/municipio";
import { anamnesesOdontoDoCidadao, planosOdontoDoCidadao } from "@/server/odonto";
import { orientacoesDoCidadao } from "@/server/orientacao";
import { problemasDoCidadao } from "@/server/problema";
import { prontoAtendimentoDoCidadao } from "@/server/pronto-atendimento";
import { historico } from "@/server/prontuario";
import { exigir, pode } from "@/server/rbac";
import { nomesDeProdutos, receitasDoCidadao } from "@/server/receita";
import { encaminhamentosDoCidadao } from "@/server/regulacao";
import { CRITERIOS_BUCAL, riscosBucaisDoCidadao } from "@/server/risco-bucal";
import { familiaDoCidadao } from "@/server/territorio";
import { imc, profissionaisDestinoDaUnidade, protocolosDeRisco, triagensDoCidadao } from "@/server/triagem";
import { catalogosVacina } from "@/server/vacinacao";
import { MOTIVOS_VISITA, visitasDoCidadao } from "@/server/visita";
import { FormDomicilio } from "../../territorio/Formularios";
import {
  avaliarExamePaciente,
  concluirProcedimentoOdonto,
  cuidadoAcao,
  darDose,
  excluir,
  situacaoProblema,
  suspender,
} from "../actions";
import {
  FormAlergias,
  FormAnamneseOdonto,
  FormAnexo,
  FormAtendimento,
  FormAtestado,
  FormBloqueioCadastro,
  FormConsumoAlimentar,
  FormContato,
  FormDadosPessoais,
  FormDente,
  FormEncaminhamentoPaciente,
  FormEvoluirProblema,
  FormFoto,
  FormLaudoApac,
  FormMedicacao,
  FormObservarPa,
  FormOrientacao,
  FormPedidoExamePaciente,
  FormPlanoCuidados,
  FormPlanoOdonto,
  FormProblema,
  FormProcedimento,
  FormProntuario,
  FormReceita,
  FormRegistroEnfermagem,
  FormRiscoBucal,
  FormTriagem,
  FormVacina,
  FormVisita,
} from "../Formularios";
import { BotaoInativar } from "./BotaoInativar";

function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

export default async function Paciente({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const s = await exigirSessao();
  exigir(s.perfil, "cidadao:ler");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [p] = await db.select().from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
  if (!p) notFound();

  const ator = comoAtor(s);
  const cfg = await obterConfigMunicipio(db);
  const fuso = cfg.fusoHorario;
  const hojePac = hojeNoFuso(fuso);

  const lerPront = pode(s.perfil, "prontuario:ler");
  const escPront = pode(s.perfil, "prontuario:escrever");
  const escCid = pode(s.perfil, "cidadao:escrever");
  const verVacinas = lerPront || pode(s.perfil, "vacina:registrar");
  const lerExames = lerPront || pode(s.perfil, "lab:ler");
  const lerReg = lerPront || pode(s.perfil, "regulacao:ler");

  const [
    doses,
    medidas,
    familiaP,
    anexos,
    pa,
    visitas,
    produtosReceita,
    planos,
    receitas,
    problemas,
    riscosBucais,
    planosCuid,
    laudosApac,
    consumos,
    acomps,
    atestados,
    atend,
    protocolosRaw,
    profissionaisDestino,
    numerosProntuario,
    doms,
    catalogosVac,
    etnias,
    avisos,
    examesPac,
    encamsPac,
    orientacoesPac,
    anamnesesOdonto,
  ] = await Promise.all([
    verVacinas
      ? db
          .select({ d: vacinacao, status: envioIntegracao.status, protocolo: envioIntegracao.protocolo })
          .from(vacinacao)
          .leftJoin(envioIntegracao, sql`${envioIntegracao.referencia} = ${vacinacao.id}::text`)
          .where(and(eq(vacinacao.cidadaoId, id), isNull(vacinacao.excluidoEm)))
          .orderBy(desc(vacinacao.aplicadaEm))
      : Promise.resolve(null),
    lerPront ? triagensDoCidadao(db, ator, id) : Promise.resolve(null),
    familiaDoCidadao(db, ator, id),
    lerPront ? anexosDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? prontoAtendimentoDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? visitasDoCidadao(db, ator, id) : Promise.resolve(null),
    escPront ? nomesDeProdutos(db, ator) : Promise.resolve([] as string[]),
    lerPront ? planosOdontoDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? receitasDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? problemasDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? riscosBucaisDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? planosDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? laudosApacDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? consumoAlimentarDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? acompanhamentosDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? atestadosDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? historico(db, ator, id) : Promise.resolve(null),
    escPront ? protocolosDeRisco(db, ator) : Promise.resolve([]),
    escPront ? profissionaisDestinoDaUnidade(db, ator) : Promise.resolve([]),
    numerosDeProntuario(db, ator, p.id),
    escCid ? dominiosPessoais(db, ator) : Promise.resolve(null),
    pode(s.perfil, "vacina:registrar") ? catalogosVacina(db, ator, hojePac) : Promise.resolve(null),
    escCid ? db.select({ codigo: etnia.codigo, nome: etnia.nome }).from(etnia).orderBy(etnia.nome) : Promise.resolve([]),
    p.ativo && lerPront ? avisosDoPaciente(db, ator, id) : Promise.resolve([]),
    lerExames ? examesDoCidadao(db, ator, id) : Promise.resolve(null),
    lerReg ? encaminhamentosDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? orientacoesDoCidadao(db, ator, id) : Promise.resolve(null),
    lerPront ? anamnesesOdontoDoCidadao(db, ator, id) : Promise.resolve(null),
  ]);

  const protocolos = protocolosRaw.map((x) => ({
    codigo: x.codigo,
    nome: x.nome,
    cores: {
      EMERGENCIA: x.vermelho,
      MUITO_URGENTE: x.laranja,
      URGENTE: x.amarelo,
      POUCO_URGENTE: x.verde,
      NORMAL: x.azul,
    },
  }));

  const faixaConsumo = faixaPorIdade(p.nascimento, hojePac);
  const temAlergia = !!(p.alergiaMedicamentos || p.alergiaAlimentos || p.alergiaOutros);

  const acoesCabecalho = p.ativo ? (
    <>
      <a className={btnSm} target="_blank" rel="noreferrer" href={`/imprimir/cartao/${p.id}`}>
        Cartão do usuário
      </a>
      {lerPront && (
        <a className={btnSm} target="_blank" rel="noreferrer" href={`/imprimir/prontuario/${p.id}`}>
          Imprimir prontuário
        </a>
      )}
      {p.sexo === "F" && escPront && (
        <a className={btnSm} target="_blank" rel="noreferrer" href={`/imprimir/citopatologico/${p.id}`}>
          Citopatológico
        </a>
      )}
    </>
  ) : undefined;

  const abas: AbaItem[] = [
    {
      id: "resumo",
      rotulo: "Cadastro e Dados",
      conteudo: (
        <div className="space-y-5">
          <Card>
            <h2 className="mb-3 text-[15px] font-semibold text-ink">Identificação e contato</h2>
            <dl className="grid gap-3 text-[13px] sm:grid-cols-3">
              <div><dt className="text-muted">Nascimento</dt><dd className="font-mono font-medium">{p.nascimento.split("-").reverse().join("/")}</dd></div>
              <div><dt className="text-muted">Sexo</dt><dd>{p.sexo === "F" ? "Feminino" : p.sexo === "M" ? "Masculino" : "Ignorado"}</dd></div>
              <div><dt className="text-muted">Mãe</dt><dd>{p.nomeMae ?? "—"}</dd></div>
              <div><dt className="text-muted">CNS</dt><dd className="font-mono">{p.cns ?? "—"}</dd></div>
              <div><dt className="text-muted">CPF</dt><dd className="font-mono">{p.cpf ?? "—"}</dd></div>
              <div><dt className="text-muted">Telefone</dt><dd>{p.telefone ?? "—"}</dd></div>
              <div className="sm:col-span-2"><dt className="text-muted">Endereço</dt><dd>{[p.logradouro && `${p.logradouro}${p.numero ? `, ${p.numero}` : ""}`, p.complemento, p.bairro, p.cep].filter(Boolean).join(" · ") || "—"}</dd></div>
              <div><dt className="text-muted">Nº do prontuário</dt><dd className="font-mono">{numerosProntuario.length ? numerosProntuario.map((n) => `${n.numero} (${n.unidade})`).join(" · ") : "—"}</dd></div>
              {familiaP && (
                <div className="sm:col-span-3">
                  <dt className="text-muted">Família{familiaP.f.numero ? ` (prontuário ${familiaP.f.numero})` : ""}</dt>
                  <dd>
                    {familiaP.membros
                      .map((m) =>
                        m.id === p.id ? (
                          <b key={m.id}>{m.nome}</b>
                        ) : (
                          <a key={m.id} href={`/pacientes/${m.id}`} className="text-accent hover:underline">
                            {m.nome}
                          </a>
                        ),
                      )
                      .flatMap((x, i) => (i ? [", ", x] : [x]))}
                  </dd>
                </div>
              )}
            </dl>
          </Card>

          {escCid && (
            <Acao titulo="Contato, endereço, foto e nº de prontuário">
              <div className="space-y-6">
                <FormFoto cidadaoId={p.id} tem={!!p.fotoCaminho} />
                <hr className="border-hairline" />
                <FormProntuario cidadaoId={p.id} atual={numerosProntuario.find((n) => n.estabelecimentoId === s.estabelecimentoId)?.numero ?? null} />
                <hr className="border-hairline" />
                <FormContato id={p.id} c={p} etnias={etnias} />
              </div>
            </Acao>
          )}

          {doms && (
            <Acao titulo="Documentos e dados sociais (RG, PIS, DNV, escolaridade)">
              <FormDadosPessoais
                id={p.id}
                doms={doms}
                d={{
                  rg: p.rg,
                  rgOrgaoEmissor: p.rgOrgaoEmissor,
                  rgUf: p.rgUf,
                  rgEmissaoEm: p.rgEmissaoEm,
                  pis: p.pis,
                  dnv: p.dnv,
                  estadoCivil: p.estadoCivil,
                  situacaoFamiliar: p.situacaoFamiliar,
                  grauInstrucao: p.grauInstrucao,
                  religiao: p.religiao,
                  ocupacaoCbo: p.ocupacaoCbo,
                }}
              />
            </Acao>
          )}

          {escPront && (
            <Acao titulo="Alergias do paciente">
              <FormAlergias cidadaoId={p.id} medicamentos={p.alergiaMedicamentos} alimentos={p.alergiaAlimentos} outros={p.alergiaOutros} />
            </Acao>
          )}

          {escCid && (
            <Acao titulo="Bloqueio de cadastro e domicílio">
              <div className="space-y-5">
                <FormBloqueioCadastro cidadaoId={p.id} tipoAtual={p.bloqueioTipo} obsAtual={p.bloqueioObs} />
                {familiaP && familiaP.dom.estabelecimentoId === s.estabelecimentoId && (
                  <>
                    <hr className="border-hairline" />
                    <FormDomicilio dom={familiaP.dom} />
                  </>
                )}
                {familiaP && familiaP.dom.estabelecimentoId !== s.estabelecimentoId && (
                  <p className="text-[13px] text-muted">O domicílio desta família é acompanhado por outra unidade.</p>
                )}
              </div>
            </Acao>
          )}

          {pode(s.perfil, "cidadao:excluir") && (
            <div className="flex justify-end">
              <BotaoInativar cidadaoId={p.id} nome={p.nome} excluirAction={excluir} />
            </div>
          )}
        </div>
      ),
    },
  ];

  if (lerPront) {
    abas.push(
      {
        id: "atendimentos",
        rotulo: "Atendimentos",
        contagem: atend?.length ?? 0,
        conteudo: (
          <div className="space-y-5">
            {escPront && (
              <Acao titulo="Novo atendimento (SOAP)" aberto>
                <FormAtendimento cidadaoId={p.id} />
              </Acao>
            )}
            {pode(s.perfil, "evolucao:escrever") && (
              <Acao titulo="Registrar procedimento realizado">
                <FormProcedimento cidadaoId={p.id} />
              </Acao>
            )}
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Histórico de atendimentos</h2>
              {!atend || atend.length === 0 ? (
                <p className="text-[13px] text-muted">Nenhum atendimento registrado.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {atend.map(({ a, profissional }) => (
                    <li key={a.id} className="space-y-1.5 py-3 text-[13px]">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
                        <span>
                          <span className="font-mono">{formatarDataHoraBr(a.criadoEm, fuso)}</span> · {profissional}
                          {a.cid10 ? ` · CID ${a.cid10}` : ""}
                        </span>
                        <Badge variant={a.status === "FINALIZADO" ? "ok" : "warn"}>{a.status}</Badge>
                      </div>
                      {([
                        ["S", a.subjetivo],
                        ["O", a.objetivo],
                        ["A", a.avaliacao],
                        ["P", a.plano],
                      ] as const)
                        .filter(([, t]) => t)
                        .map(([k, t]) => (
                          <p key={k} className="text-ink">
                            <b className="mr-2 font-mono text-accent">{k}</b>
                            {t}
                          </p>
                        ))}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-ink">Problemas e condições</h2>
              </div>
              {problemas && problemas.length > 0 ? (
                <ul className="mb-4 divide-y divide-hairline">
                  {problemas.map((x) => (
                    <li key={x.id} className="space-y-2 py-3 text-[13px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <b>{x.descricao}</b>
                          {x.cid10 ? ` · ${x.cid10}` : ""}
                          {x.ciap ? ` · CIAP ${x.ciap}` : ""}
                          <Badge variant={x.situacao === "ATIVO" ? "bad" : "neutral"} className="ml-2">
                            {x.situacao.toLowerCase()}
                          </Badge>
                          {x.inicioEm ? <span className="ml-2 text-muted">desde {x.inicioEm.split("-").reverse().join("/")}</span> : null}
                        </span>
                        {escPront && (
                          <form action={situacaoProblema} className="flex gap-1.5">
                            <input type="hidden" name="id" value={x.id} />
                            <input type="hidden" name="cidadaoId" value={p.id} />
                            {(["ATIVO", "LATENTE", "RESOLVIDO"] as const)
                              .filter((st) => st !== x.situacao)
                              .map((st) => (
                                <button key={st} name="situacao" value={st} className={btnSm}>
                                  {st.toLowerCase()}
                                </button>
                              ))}
                          </form>
                        )}
                      </div>
                      {x.evolucoes.length > 0 && (
                        <ul className="space-y-1 border-l-2 border-hairline pl-3 text-[12px] text-ink-secondary">
                          {x.evolucoes.map((ev) => (
                            <li key={ev.id}>
                              <span className="font-mono text-muted">{formatarDataBr(ev.criadoEm, fuso)}</span> · {ev.profissional}: {ev.texto}
                            </li>
                          ))}
                        </ul>
                      )}
                      {escPront && <FormEvoluirProblema problemaId={x.id} cidadaoId={p.id} />}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mb-4 text-[13px] text-muted">Nenhum problema registrado.</p>
              )}
              {escPront && (
                <Acao titulo="Registrar problema ou condição" className="mb-0">
                  <FormProblema cidadaoId={p.id} />
                </Acao>
              )}
            </Card>
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Orientações ao paciente (folha de recomendações)</h2>
              {escPront && <FormOrientacao cidadaoId={p.id} />}
              {orientacoesPac && orientacoesPac.length > 0 && (
                <ul className="mt-4 divide-y divide-hairline text-[13px]">
                  {orientacoesPac.map(({ o, profissional, unidade }) => (
                    <li key={o.id} className="space-y-1 py-2.5">
                      <div className="flex items-center justify-between gap-2 text-[12px] text-muted">
                        <span>{formatarDataHoraBr(o.criadoEm, fuso)} · {profissional} · {unidade}</span>
                        <a href={`/imprimir/orientacao/${o.id}`} target="_blank" className={btnSm}>
                          Imprimir orientações
                        </a>
                      </div>
                      <p className="whitespace-pre-wrap text-ink">{o.texto}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Plano de cuidados, puericultura e APAC</h2>
              {((planosCuid && planosCuid.length > 0) || (acomps && acomps.length > 0)) && (
                <ul className="mb-4 divide-y divide-hairline text-[13px]">
                  {(acomps ?? []).map((a) => (
                    <li key={a.id} className="flex items-center justify-between py-2">
                      <span>
                        Puericultura · desde {a.inicioEm.split("-").reverse().join("/")}
                        {a.fimEm ? ` até ${a.fimEm.split("-").reverse().join("/")}` : " · em aberto"}
                      </span>
                      {!a.fimEm && escPront && (
                        <form action={cuidadoAcao}>
                          <input type="hidden" name="id" value={a.id} />
                          <input type="hidden" name="cidadaoId" value={p.id} />
                          <button name="acao" value="ENCERRAR_ACOMP" className={`${btnSm} text-bad`}>
                            Encerrar
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                  {(planosCuid ?? []).map((x) => (
                    <li key={x.id} className="flex items-center justify-between py-2">
                      <span>
                        Plano de cuidados{x.tipo ? ` (${x.tipo})` : ""} · {x.inicioEm.split("-").reverse().join("/")}
                        {x.fimEm ? ` a ${x.fimEm.split("-").reverse().join("/")}` : " · em aberto"}
                        {x.consideracoes ? <span className="text-muted"> — {x.consideracoes}</span> : null}
                      </span>
                      {!x.fimEm && escPront && (
                        <form action={cuidadoAcao}>
                          <input type="hidden" name="id" value={x.id} />
                          <input type="hidden" name="cidadaoId" value={p.id} />
                          <button name="acao" value="ENCERRAR_PLANO" className={`${btnSm} text-bad`}>
                            Encerrar
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {escPront && (
                <div className="space-y-3">
                  <Acao titulo="Plano de cuidados" className="mb-0">
                    <FormPlanoCuidados cidadaoId={p.id} />
                  </Acao>
                  {!(acomps ?? []).some((a) => !a.fimEm) && (
                    <form action={cuidadoAcao}>
                      <input type="hidden" name="cidadaoId" value={p.id} />
                      <button name="acao" value="INICIAR_PUERICULTURA" className={btnSm}>
                        + Iniciar acompanhamento de puericultura
                      </button>
                    </form>
                  )}
                  <Acao titulo="Laudo para solicitação de APAC" className="mb-0">
                    <FormLaudoApac cidadaoId={p.id} />
                    {laudosApac && laudosApac.length > 0 && (
                      <ul className="mt-4 divide-y divide-hairline text-[13px]">
                        {laudosApac.map((l) => (
                          <li key={l.id} className="flex justify-between py-2">
                            <span>
                              {formatarDataBr(l.criadoEm, fuso)} · {l.procedimentoPrincipal}
                              {l.secundarios.length ? ` + ${l.secundarios.length}` : ""}
                            </span>
                            <a className="text-accent hover:underline" target="_blank" href={`/imprimir/laudo-apac/${l.id}`}>
                              Imprimir
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Acao>
                </div>
              )}
            </Card>
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Documentos anexados</h2>
              {!anexos || anexos.length === 0 ? (
                <p className="mb-3 text-[13px] text-muted">Nenhum documento anexado.</p>
              ) : (
                <ul className="mb-4 divide-y divide-hairline text-[13px]">
                  {anexos.map((a) => (
                    <li key={a.id} className="py-2">
                      <a href={`/pacientes/anexo/${a.id}`} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">
                        {a.nome}
                      </a>
                      <span className="text-muted">
                        {" "}
                        · {formatarDataBr(a.criadoEm, fuso)} · {Math.max(1, Math.round(a.tamanho / 1024))} KB{a.restrito ? " · restrito" : ""}
                        {a.descricao ? ` · ${a.descricao}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {escPront && <FormAnexo cidadaoId={p.id} />}
            </Card>
          </div>
        ),
      },
      {
        id: "triagem",
        rotulo: "Sinais Vitais e Triagem",
        contagem: medidas?.length ?? 0,
        conteudo: (
          <div className="space-y-5" id="medidas">
            <div className="flex justify-end">
              <a className={btnSm} href={`/pacientes/${p.id}/curvas`}>
                Curvas de crescimento (peso, estatura e IMC)
              </a>
            </div>
            {escPront && (
              <Card>
                <h2 className="mb-3 text-[15px] font-semibold text-ink">Registrar sinais vitais, antropometria e classificação de risco</h2>
                <FormTriagem cidadaoId={p.id} protocolos={protocolos} profissionaisDestino={profissionaisDestino} />
              </Card>
            )}
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Histórico de medidas</h2>
              {!medidas || medidas.length === 0 ? (
                <p className="text-[13px] text-muted">Nenhuma medida registrada.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {medidas.map((t) => {
                    const itens = [
                      t.pesoKg && `${Number(t.pesoKg)} kg`,
                      t.alturaCm && `${Number(t.alturaCm)} cm`,
                      imc(t.pesoKg, t.alturaCm) && `IMC ${imc(t.pesoKg, t.alturaCm)}`,
                      t.paSistolica && `PA ${t.paSistolica}/${t.paDiastolica}`,
                      t.temperaturaC && `${Number(t.temperaturaC)} °C`,
                      t.frequenciaCardiaca && `FC ${t.frequenciaCardiaca}`,
                      t.frequenciaRespiratoria && `FR ${t.frequenciaRespiratoria}`,
                      t.saturacaoO2 && `SpO₂ ${t.saturacaoO2}%`,
                      t.glicemia && `Glicemia ${t.glicemia}`,
                      t.cinturaCm && `Cintura ${Number(t.cinturaCm)} cm`,
                      t.quadrilCm && `Quadril ${Number(t.quadrilCm)} cm`,
                      t.reguaDor !== null && `Dor ${t.reguaDor}/10`,
                      t.risco && `Risco ${t.risco.replaceAll("_", " ").toLowerCase()}`,
                      t.profissionalDestinoNome && `Encaminhado para ${t.profissionalDestinoNome}`,
                    ].filter(Boolean);
                    return (
                      <li key={t.id} className="py-2.5 text-[13px]">
                        <span className="font-mono text-[12px] text-muted">{formatarDataHoraBr(t.medidaEm, fuso)}</span>
                        <p className="mt-0.5 text-ink">{itens.join(" · ")}</p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        ),
      },
      {
        id: "receitas",
        rotulo: "Receitas e Atestados",
        contagem: (receitas?.length ?? 0) + (atestados?.length ?? 0),
        conteudo: (
          <div className="space-y-5">
            {pode(s.perfil, "prescricao:escrever") && (
              <Acao titulo="Emitir nova receita" aberto>
                <FormReceita cidadaoId={p.id} produtos={produtosReceita} />
              </Acao>
            )}
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Receitas emitidas</h2>
              {!receitas || receitas.length === 0 ? (
                <p className="text-[13px] text-muted">Nenhuma receita emitida.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {receitas.map(({ r, itens }) => (
                    <li key={r.id} className="space-y-1 py-3 text-[13px]">
                      <div className="flex justify-between text-[12px] text-muted">
                        <span>
                          {r.emitidaEm} · válida por {r.validadeDias} dias{r.usoContinuo ? " · uso contínuo" : ""}
                        </span>
                        <a href={`/imprimir/receita/${r.id}`} target="_blank" className="font-medium text-accent hover:underline">
                          Imprimir
                        </a>
                      </div>
                      {itens.map((i) => (
                        <p key={i.id}>
                          <b>{i.medicamento}</b>
                          {i.concentracao ? ` ${i.concentracao}` : ""} — {i.posologia}
                          {i.viaAdministracao ? ` · via ${i.viaAdministracao.toLowerCase()}` : ""}
                          {i.frequenciaDuracao ? ` · ${i.frequenciaDuracao}` : ""} <span className="text-muted">(qtd. {i.quantidade})</span>
                        </p>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {escPront && (
              <Acao titulo="Emitir atestado ou declaração">
                <FormAtestado cidadaoId={p.id} />
              </Acao>
            )}
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Atestados e declarações</h2>
              {!atestados || atestados.length === 0 ? (
                <p className="text-[13px] text-muted">Nenhum atestado emitido.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {atestados.map((a) => (
                    <li key={a.id} className="flex justify-between py-2.5 text-[13px]">
                      <span>
                        {ROTULO_ATESTADO[a.tipo as keyof typeof ROTULO_ATESTADO] ?? a.tipo}
                        {a.dias ? ` · ${a.dias} dia(s)` : ""}{" "}
                        <span className="text-muted">· {a.dataInicial.split("-").reverse().join("/")}</span>
                      </span>
                      <a href={`/imprimir/atestado/${a.id}`} target="_blank" className="font-medium text-accent hover:underline">
                        Imprimir
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        ),
      },
    );
  }

  if (verVacinas) {
    abas.push({
      id: "vacinas",
      rotulo: "Vacinação",
      contagem: doses?.length ?? 0,
      conteudo: (
        <div className="space-y-5">
          {pode(s.perfil, "vacina:registrar") && catalogosVac && (
            <Acao titulo="Registrar dose de vacina" aberto>
              <FormVacina cidadaoId={p.id} cat={catalogosVac} />
            </Acao>
          )}
          <Card>
            <h2 className="mb-3 text-[15px] font-semibold text-ink">Carteira de vacinação</h2>
            {!doses || doses.length === 0 ? (
              <p className="text-[13px] text-muted">Nenhuma dose registrada.</p>
            ) : (
              <ul className="divide-y divide-hairline">
                {doses.map(({ d, status, protocolo }) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[13px]">
                    <span>
                      <b>{d.imunobiologico}</b> · dose {d.dose} · lote <span className="font-mono">{d.lote}</span> · {d.aplicadaEm}
                      {d.proximaDose ? ` · próxima ${d.proximaDose.split("-").reverse().join("/")}` : ""}
                    </span>
                    <Badge variant={status === "ENVIADO" ? "ok" : status === "ERRO" ? "bad" : "neutral"}>
                      RNDS: {status ?? "—"}
                      {protocolo ? ` (${protocolo})` : ""}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ),
    });
  }

  if (lerPront) {
    abas.push(
      {
        id: "odonto",
        rotulo: "Odontologia",
        contagem: planos?.length ?? 0,
        conteudo: (
          <div className="space-y-5">
            {escPront && (
              <Acao titulo="Novo plano de tratamento odontológico">
                <FormPlanoOdonto cidadaoId={p.id} />
              </Acao>
            )}
            {escPront && planos && planos.some((x) => x.p.estabelecimentoId === s.estabelecimentoId) && (
              <Acao titulo="Odontograma (marcar dente)">
                <FormDente
                  cidadaoId={p.id}
                  planos={planos
                    .filter((x) => x.p.estabelecimentoId === s.estabelecimentoId)
                    .map((x) => ({ id: x.p.id, rotulo: `Início ${x.p.inicio}` }))}
                />
              </Acao>
            )}
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Planos de tratamento</h2>
              {!planos || planos.length === 0 ? (
                <p className="text-[13px] text-muted">Nenhum plano odontológico registrado.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {planos.map(({ p: pl, itens, dentes }) => (
                    <li key={pl.id} className="space-y-1.5 py-3 text-[13px]">
                      <div className="text-[12px] text-muted">
                        Início {pl.inicio} · {pl.situacao.replace("_", " ").toLowerCase()}
                      </div>
                      {dentes.length > 0 && (
                        <div className="text-[12px] text-muted">
                          {([
                            ["ausente", "ausentes"],
                            ["extraido", "extraídos"],
                            ["extracaoPrevista", "extração prevista"],
                            ["raioX", "com raio-X"],
                            ["sulcoPigmentado", "sulco pigmentado"],
                          ] as const).map(([k, rot]) => {
                            const l = dentes.filter((d) => d[k]).map((d) => d.dente);
                            return l.length ? (
                              <div key={k}>
                                Dentes {rot}: {l.join(", ")}
                              </div>
                            ) : null;
                          })}
                        </div>
                      )}
                      {itens.map((i) => (
                        <div key={i.id} className="flex items-center justify-between gap-3">
                          <span>
                            <span className="font-mono">{i.procedimento}</span>
                            {i.dente ? ` · dente ${i.dente}` : ""}
                            {i.face ? ` ${i.face}` : ""}
                            {i.sextante ? ` · sextante ${i.sextante}` : ""}
                            {i.dataPrevista ? ` · previsto ${i.dataPrevista}` : ""}{" "}
                            <span className="text-muted">({i.situacao.replace("_", " ").toLowerCase()})</span>
                          </span>
                          {(i.situacao === "PREVISTO" || i.situacao === "EM_ANDAMENTO") && escPront && (
                            <form action={concluirProcedimentoOdonto}>
                              <input type="hidden" name="id" value={i.id} />
                              <input type="hidden" name="cidadaoId" value={p.id} />
                              <button className={btnSm}>Concluir</button>
                            </form>
                          )}
                        </div>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {escPront && (
              <Acao titulo="Anamnese odontológica">
                <FormAnamneseOdonto cidadaoId={p.id} />
              </Acao>
            )}
            {anamnesesOdonto && anamnesesOdonto.length > 0 && (
              <Card>
                <h2 className="mb-3 text-[15px] font-semibold text-ink">Histórico de anamnese odontológica</h2>
                <ul className="divide-y divide-hairline text-[13px]">
                  {anamnesesOdonto.map(({ a, profissional, unidade }) => (
                    <li key={a.id} className="space-y-1 py-2.5">
                      <div className="text-[12px] text-muted">
                        {formatarDataHoraBr(a.criadoEm, fuso)} · {profissional} · {unidade}
                        {a.sangramentoGengival ? " · Sangramento gengival" : ""}
                        {a.sensibilidade ? " · Sensibilidade" : ""}
                      </div>
                      {a.queixaPrincipal && <p><b>Queixa:</b> {a.queixaPrincipal}</p>}
                      {a.historiaDoenca && <p><b>História:</b> {a.historiaDoenca}</p>}
                      {(a.alergias || a.usoMedicamentos) && (
                        <p className="text-[12px] text-ink-secondary">
                          {a.alergias ? `Alergias: ${a.alergias}` : ""}
                          {a.alergias && a.usoMedicamentos ? " · " : ""}
                          {a.usoMedicamentos ? `Medicamentos: ${a.usoMedicamentos}` : ""}
                        </p>
                      )}
                      {a.habitos && <p className="text-[12px] text-ink-secondary">Hábitos: {a.habitos}</p>}
                      {a.observacao && <p className="text-[12px] text-muted">Obs.: {a.observacao}</p>}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {escPront && (
              <Acao titulo="Estratificação de risco em saúde bucal">
                <FormRiscoBucal cidadaoId={p.id} criterios={CRITERIOS_BUCAL} />
              </Acao>
            )}
            {riscosBucais && riscosBucais.length > 0 && (
              <Card>
                <h2 className="mb-3 text-[15px] font-semibold text-ink">Histórico de risco bucal</h2>
                <ul className="divide-y divide-hairline text-[13px]">
                  {riscosBucais.slice(0, 5).map((x) => (
                    <li key={x.id} className="py-2">
                      {formatarDataBr(x.criadoEm, fuso)} ·{" "}
                      <b className={x.risco === "ALTO" ? "text-bad" : ""}>{x.risco === "MEDIO" ? "médio" : x.risco.toLowerCase()}</b> ·{" "}
                      {x.pontos} pontos
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        ),
      },
      {
        id: "pa",
        rotulo: "Pronto-Atendimento",
        contagem: (pa?.medicacoes.length ?? 0) + (pa?.registros.length ?? 0),
        conteudo: (
          <div className="space-y-5">
            {escPront && (
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <FormObservarPa cidadaoId={p.id} />
                  <a href="/pronto-atendimento" className={btnSm}>
                    Abrir Sala de Medicação / P.A.
                  </a>
                </div>
              </Card>
            )}
            {pode(s.perfil, "prescricao:escrever") && (
              <Acao titulo="Prescrever medicação (pronto-atendimento)">
                <FormMedicacao cidadaoId={p.id} />
              </Acao>
            )}
            {pode(s.perfil, "evolucao:escrever") && (
              <Acao titulo="Registro de enfermagem">
                <FormRegistroEnfermagem cidadaoId={p.id} />
              </Acao>
            )}
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-ink">Medicações prescritas e evolução</h2>
                {pa && pa.registros.length > 0 && (
                  <a href={`/imprimir/evolucao-enfermagem/${p.id}`} target="_blank" className={btnSm}>
                    Imprimir evolução de enfermagem
                  </a>
                )}
              </div>
              {!pa || (pa.medicacoes.length === 0 && pa.registros.length === 0) ? (
                <p className="text-[13px] text-muted">Nenhum registro de pronto-atendimento.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {pa.medicacoes.map(({ m, doses: dMed }) => (
                    <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-[13px]">
                      <span>
                        <b>{m.medicamento}</b> — {m.posologia}
                        {m.via ? ` (${m.via})` : ""}{" "}
                        <span className="text-muted">
                          · {m.status.toLowerCase()} · {dMed.length} dose(s)
                          {dMed[0] ? `, última ${formatarDataHoraBr(dMed[0].administradaEm, fuso)}` : ""}
                        </span>
                      </span>
                      {m.status === "ATIVA" && (pode(s.perfil, "dose:administrar") || pode(s.perfil, "prescricao:escrever")) && (
                        <span className="flex gap-2">
                          {pode(s.perfil, "dose:administrar") && (
                            <form action={darDose}>
                              <input type="hidden" name="id" value={m.id} />
                              <input type="hidden" name="cidadaoId" value={p.id} />
                              <button className={btnSm}>Dar dose</button>
                            </form>
                          )}
                          {pode(s.perfil, "prescricao:escrever") && (
                            <form action={suspender}>
                              <input type="hidden" name="id" value={m.id} />
                              <input type="hidden" name="cidadaoId" value={p.id} />
                              <button className={`${btnSm} text-bad`}>Suspender</button>
                            </form>
                          )}
                        </span>
                      )}
                    </li>
                  ))}
                  {pa.registros.map((r) => (
                    <li key={r.id} className="py-2.5 text-[13px]">
                      <span className="font-mono text-[12px] text-muted">{formatarDataHoraBr(r.registradoEm, fuso)}</span>
                      <p className="mt-0.5 whitespace-pre-line">{r.texto}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        ),
      },
      {
        id: "visitas",
        rotulo: "Visitas e Consumo",
        contagem: (visitas?.length ?? 0) + (consumos?.length ?? 0),
        conteudo: (
          <div className="space-y-5">
            {escPront && (
              <Acao titulo="Registrar visita domiciliar">
                <FormVisita cidadaoId={p.id} motivos={Object.entries(MOTIVOS_VISITA)} />
              </Acao>
            )}
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Visitas domiciliares</h2>
              {!visitas || visitas.length === 0 ? (
                <p className="text-[13px] text-muted">Nenhuma visita registrada.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {visitas.map((v) => (
                    <li key={v.id} className="py-2.5 text-[13px]">
                      <span className="text-[12px] text-muted">
                        {v.dataVisita} · {["", "realizada", "recusada", "ausente"][v.desfecho]}
                      </span>
                      <p>
                        {v.motivos.map((m) => MOTIVOS_VISITA[m as keyof typeof MOTIVOS_VISITA] ?? m).join(" · ") || "—"}
                        {v.observacao ? ` — ${v.observacao}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {escPront && p.ativo && (
              <Acao titulo={`Marcadores de consumo alimentar (${FAIXAS[faixaConsumo]})`}>
                <FormConsumoAlimentar cidadaoId={p.id} faixa={faixaConsumo} hoje={hojePac} />
                {consumos && consumos.length > 0 && (
                  <ul className="mt-4 divide-y divide-hairline text-[13px]">
                    {consumos.map((c) => (
                      <li key={c.id} className="py-2">
                        {c.data.split("-").reverse().join("/")} · {FAIXAS[c.faixa as keyof typeof FAIXAS]}
                      </li>
                    ))}
                  </ul>
                )}
              </Acao>
            )}
          </div>
        ),
      },
      {
        id: "exames",
        rotulo: "Exames e Encaminhamentos",
        contagem: (examesPac?.length ?? 0) + (encamsPac?.length ?? 0),
        conteudo: (
          <div className="space-y-5">
            {pode(s.perfil, "lab:solicitar") && p.ativo && (
              <Acao titulo="Solicitar exame (laboratorial ou imagem)">
                <FormPedidoExamePaciente cidadaoId={p.id} />
              </Acao>
            )}
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Exames solicitados</h2>
              {!examesPac || examesPac.length === 0 ? (
                <p className="text-[13px] text-muted">Nenhum exame solicitado nesta unidade.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {examesPac.map(({ e, solicitante, avaliadoPor }) => (
                    <li key={e.id} className="space-y-1.5 py-3 text-[13px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <b>{e.nomeExame}</b>
                          <Badge variant={e.tipo === "IMAGEM" ? "accent" : "neutral"} className="ml-2">
                            {e.tipo === "IMAGEM" ? "Imagem" : "Lab"}
                          </Badge>
                          <Badge variant={e.status === "RESULTADO" || e.status === "ENTREGUE" ? "ok" : e.status === "CANCELADO" ? "bad" : "warn"} className="ml-1.5">
                            {e.status.toLowerCase()}
                          </Badge>
                          {e.criticidade !== "NORMAL" && (
                            <Badge variant={e.criticidade === "URGENCIA" ? "bad" : "warn"} className="ml-1.5">
                              {e.criticidade.toLowerCase()}
                            </Badge>
                          )}
                        </span>
                        <span className="flex flex-wrap items-center gap-2">
                          {(e.status === "SOLICITADO" || e.status === "COLETADO") && (
                            <a href={`/imprimir/exames/${p.id}`} target="_blank" className={btnSm}>
                              Requisição
                            </a>
                          )}
                          {(e.status === "RESULTADO" || e.status === "ENTREGUE") && (
                            <a href={`/imprimir/laudo/${e.id}`} target="_blank" className={btnSm}>
                              Imprimir laudo
                            </a>
                          )}
                          {escPront && (e.status === "RESULTADO" || e.status === "ENTREGUE") && !e.avaliadoEm && (
                            <form action={avaliarExamePaciente}>
                              <input type="hidden" name="id" value={e.id} />
                              <input type="hidden" name="cidadaoId" value={p.id} />
                              <button className={btnSm}>Dar ciência / avaliar</button>
                            </form>
                          )}
                        </span>
                      </div>
                      <div className="text-[12px] text-muted">
                        Solicitado em {formatarDataBr(e.criadoEm, fuso)} por {solicitante}
                        {e.prestadorDestino ? ` · Prestador: ${e.prestadorDestino}` : ""}
                        {e.dataPrevista ? ` · Previsto: ${e.dataPrevista.split("-").reverse().join("/")}${e.horaPrevista ? ` ${e.horaPrevista}` : ""}` : ""}
                        {e.avaliadoEm ? ` · Avaliado em ${formatarDataBr(e.avaliadoEm, fuso)}${avaliadoPor ? ` por ${avaliadoPor}` : ""}` : ""}
                      </div>
                      {(e.resultado || e.laudoTexto) && (
                        <div className="rounded bg-surface-soft px-2.5 py-1.5 text-[12px] text-ink">
                          {e.resultado && (
                            <span>
                              <b>Resultado:</b> {e.resultado} {e.unidade ?? ""} {e.referencia ? `(Ref.: ${e.referencia})` : ""}
                            </span>
                          )}
                          {e.laudoTexto && <p className="mt-1 whitespace-pre-wrap text-ink-secondary">{e.laudoTexto}</p>}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {pode(s.perfil, "regulacao:solicitar") && p.ativo && (
              <Acao titulo="Encaminhar para especialidade (regulação)">
                <FormEncaminhamentoPaciente cidadaoId={p.id} />
              </Acao>
            )}
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Encaminhamentos e regulação</h2>
              {!encamsPac || encamsPac.length === 0 ? (
                <p className="text-[13px] text-muted">Nenhum encaminhamento registrado.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {encamsPac.map(({ e, solicitante, unidade }) => (
                    <li key={e.id} className="space-y-1 py-3 text-[13px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <b>{e.especialidade}</b> · CID {e.cid10}
                          <Badge variant={e.risco === "VERMELHO" ? "bad" : e.risco === "AMARELO" ? "warn" : "neutral"} className="ml-2">
                            {e.risco.toLowerCase()}
                          </Badge>
                          <Badge variant={e.status === "AGENDADO" || e.status === "CONCLUIDO" ? "ok" : e.status === "CANCELADO" ? "bad" : "warn"} className="ml-1.5">
                            {e.status.toLowerCase()}
                          </Badge>
                        </span>
                        <a href={`/imprimir/encaminhamento/${e.id}`} target="_blank" className={btnSm}>
                          Imprimir guia
                        </a>
                      </div>
                      <div className="text-[12px] text-muted">
                        {formatarDataBr(e.criadoEm, fuso)} · {unidade} · {solicitante}
                        {e.destino ? ` · Agendado em ${e.destino}` : ""}
                        {e.dataAgendada ? ` (${e.dataAgendada.split("-").reverse().join("/")})` : ""}
                      </div>
                      <p className="text-[12px] text-ink-secondary">{e.justificativa}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        ),
      },
    );
  }

  return (
    <Shell titulo={p.nome} subtitulo={p.nomeSocial ? `Nome social: ${p.nomeSocial}` : undefined} acoes={acoesCabecalho}>
      {/* Cabeçalho clínico resumido */}
      <Card className="mb-5">
        <div className="flex flex-wrap items-center gap-4">
          {p.fotoCaminho ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/pacientes/foto/${p.id}`} alt={`Foto de ${p.nome}`} className="h-16 w-16 rounded-xl object-cover border border-hairline" />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-[18px] font-semibold text-accent-hover">
              {iniciais(p.nome)}
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[13px] text-ink-secondary">Nasc. {p.nascimento.split("-").reverse().join("/")}</span>
              {p.cpf && <Badge>CPF {p.cpf}</Badge>}
              {p.cns && <Badge>CNS {p.cns}</Badge>}
              {!p.ativo && <Badge variant="bad">Inativo</Badge>}
              {p.bloqueioTipo && <Badge variant="warn">Cadastro bloqueado</Badge>}
            </div>
            <div className="text-[13px] text-muted">
              {p.nomeMae ? `Mãe: ${p.nomeMae}` : "Mãe não informada"}
              {numerosProntuario.length ? ` · Prontuário ${numerosProntuario.map((n) => n.numero).join(", ")}` : ""}
            </div>
          </div>
        </div>
        {temAlergia && (
          <AlertBanner tipo="erro" titulo="Alerta de alergias" className="mt-4">
            {[
              p.alergiaMedicamentos && `Medicamentos: ${p.alergiaMedicamentos}`,
              p.alergiaAlimentos && `Alimentos: ${p.alergiaAlimentos}`,
              p.alergiaOutros && `Outras: ${p.alergiaOutros}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </AlertBanner>
        )}
        {avisos.length > 0 && (
          <AlertBanner tipo="aviso" titulo="Avisos clínicos" className="mt-3">
            <ul className="list-disc space-y-0.5 pl-5">
              {avisos.map((a) => (
                <li key={a.texto} className={a.gravidade === "ALERTA" ? "font-semibold text-bad" : ""}>
                  {a.texto}
                </li>
              ))}
            </ul>
          </AlertBanner>
        )}
      </Card>

      <Abas abas={abas} abaInicial={sp.aba} hashParaAba={{ medidas: "triagem" }} />
    </Shell>
  );
}
