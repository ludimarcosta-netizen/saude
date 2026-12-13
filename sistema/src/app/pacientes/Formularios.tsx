"use client";
import { BLOCOS_BUCAL } from "@/lib/domain/risco-bucal-blocos";
import { TIPOS_RECEITA } from "@/lib/domain/tipos-receita";
import { TIPOS_BLOQUEIO } from "@/lib/domain/tipos-bloqueio";
import { useActionState, useState } from "react";
import { PERGUNTAS, REFEICOES, RESPOSTA, type Faixa } from "@/lib/integracoes/esus/consumo-alimentar";
import { alergias, bloqueioCadastro, dadosPessoais, foto, numeroProntuario, registrarConsumo, laudarApac, anexar, atender, atestar, planejar, problemar, riscoBucal, cadastrar, receitar, salvarContato, registrarEnf, medicar, planejarOdonto, marcarDente, triar, visitar, vacinar, registrarProcedimento, type Estado } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-4 py-3 text-[17px] text-ink outline-none";
const rotulo = "block text-[14px] text-muted";

function Msg({ e }: { e: Estado }) {
  return (<>
    {e.erro && <p role="alert" className="text-[14px] text-bad">{e.erro}</p>}
    {e.ok && <p role="status" className="text-[14px] text-ok">{e.ok}</p>}
  </>);
}
const botao = "rounded-full bg-accent px-5 py-2.5 text-[15px] text-white disabled:opacity-60";

type Contato = { telefone: string | null; email: string | null; cep: string | null; logradouro: string | null; numero: string | null; complemento: string | null; bairro: string | null; municipioIbge: string | null; uf: string | null; racaCor: number | null; etnia?: string | null; nacionalidade: number | null; nomePai: string | null; municipioNascimentoIbge: string | null; situacaoRua: boolean | null };
export function FormCidadao() {
  const c = undefined as Contato | undefined;
  const [e, acao, p] = useActionState<Estado, FormData>(cadastrar, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-2" aria-label="Novo paciente">
      <label className={`${rotulo} sm:col-span-2`}>Nome completo<input name="nome" required className={campo} /></label>
      <label className={rotulo}>Nome social<input name="nomeSocial" className={campo} /></label>
      <label className={rotulo}>Nome da mãe<input name="nomeMae" className={campo} /></label>
      <label className={rotulo}>Nascimento<input name="nascimento" type="date" required className={campo} /></label>
      <label className={rotulo}>Sexo
        <select name="sexo" className={campo}><option value="F">Feminino</option><option value="M">Masculino</option><option value="I">Ignorado</option></select></label>
      <label className={rotulo}>CNS<input name="cns" inputMode="numeric" className={campo} /></label>
      <label className={rotulo}>CPF<input name="cpf" inputMode="numeric" className={campo} /></label>
      <label className={rotulo}>Telefone (com DDD)<input name="telefone" inputMode="tel" defaultValue={c?.telefone ?? ""} className={campo} /></label>
      <label className={rotulo}>E-mail<input name="email" type="email" defaultValue={c?.email ?? ""} className={campo} /></label>
      <label className={rotulo}>CEP<input name="cep" inputMode="numeric" defaultValue={c?.cep ?? ""} className={campo} /></label>
      <label className={rotulo}>Logradouro<input name="logradouro" defaultValue={c?.logradouro ?? ""} className={campo} /></label>
      <label className={rotulo}>Número<input name="numero" defaultValue={c?.numero ?? ""} className={campo} /></label>
      <label className={rotulo}>Complemento<input name="complemento" defaultValue={c?.complemento ?? ""} className={campo} /></label>
      <label className={rotulo}>Bairro<input name="bairro" defaultValue={c?.bairro ?? ""} className={campo} /></label>
      <label className={rotulo}>Município (código IBGE)<input name="municipioIbge" inputMode="numeric" defaultValue={c?.municipioIbge ?? ""} className={campo} /></label>
      <label className={rotulo}>UF<input name="uf" maxLength={2} defaultValue={c?.uf ?? ""} className={campo} /></label>
      <label className={rotulo}>Raça/cor<select name="racaCor" defaultValue={c?.racaCor ?? ""} className={campo}><option value="">Não informada</option><option value="1">Branca</option><option value="2">Preta</option><option value="3">Parda</option><option value="4">Amarela</option><option value="5">Indígena</option></select></label>
      <label className={rotulo}>Nacionalidade<select name="nacionalidade" defaultValue={c?.nacionalidade ?? ""} className={campo}><option value="">Não informada</option><option value="1">Brasileira</option><option value="2">Naturalizada</option><option value="3">Estrangeira</option></select></label>
      <label className={rotulo}>Nome do pai<input name="nomePai" defaultValue={c?.nomePai ?? ""} className={campo} /></label>
      <label className={rotulo}>Município de nascimento (IBGE, 7 dígitos)<input name="municipioNascimentoIbge" inputMode="numeric" maxLength={7} defaultValue={c?.municipioNascimentoIbge ?? ""} className={campo} /></label>
      <label className={rotulo}>Em situação de rua<select name="situacaoRua" defaultValue={c?.situacaoRua === null || c?.situacaoRua === undefined ? "" : String(c.situacaoRua)} className={campo}><option value="">Não informado</option><option value="false">Não</option><option value="true">Sim</option></select></label>
      <div className="sm:col-span-2 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>{p ? "Salvando…" : "Cadastrar"}</button></div>
    </form>
  );
}

type ItemCat = { codigo: string; nome?: string; descricao?: string };
export type CatalogosVacina = { imunobiologicos: ItemCat[]; doses: ItemCat[]; estrategias: ItemCat[]; grupos: ItemCat[]; locais: ItemCat[]; vias: ItemCat[]; fabricantes: ItemCat[]; lotes: { imunobiologico: string; lote: string; validade: string | null; fabricante: string | null }[] };

/** Registro de dose: imunobiológico, dose, estratégia, grupo, local, via e fabricante vêm dos catálogos da vacinação; o lote sugere os lotes do imunobiológico e preenche validade e fabricante. Catálogo vazio vira campo de texto. */
export function FormVacina({ cidadaoId, cat }: { cidadaoId: string; cat: CatalogosVacina }) {
  const [e, acao, p] = useActionState<Estado, FormData>(vacinar, {});
  const [imuno, setImuno] = useState(""), [lote, setLote] = useState(""), [validade, setValidade] = useState(""), [fab, setFab] = useState("");
  const rot = (c: ItemCat) => c.nome ?? c.descricao ?? c.codigo;
  const escolha = (nome: string, lista: ItemCat[], obrigatorio = false, valor?: string, aoMudar?: (v: string) => void) => lista.length
    ? <select name={nome} required={obrigatorio} {...(valor !== undefined ? { value: valor, onChange: (ev: React.ChangeEvent<HTMLSelectElement>) => aoMudar?.(ev.target.value) } : { defaultValue: "" })} className={campo}><option value="">—</option>{lista.map((c) => <option key={c.codigo} value={c.codigo}>{rot(c)}</option>)}</select>
    : <input name={nome} required={obrigatorio} {...(valor !== undefined ? { value: valor, onChange: (ev: React.ChangeEvent<HTMLInputElement>) => aoMudar?.(ev.target.value) } : {})} className={campo} />;
  const lotesDoImuno = cat.lotes.filter((l) => l.imunobiologico === imuno);
  function mudarLote(v: string) {
    setLote(v);
    const m = lotesDoImuno.find((l) => l.lote === v);
    if (m) { if (m.validade) setValidade(m.validade); if (m.fabricante) setFab(m.fabricante); }
  }
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-2" aria-label="Registrar vacina">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Imunobiológico{escolha("imunobiologico", cat.imunobiologicos, true, imuno, setImuno)}</label>
      <label className={rotulo}>Dose{escolha("dose", cat.doses, true)}</label>
      <label className={rotulo}>Lote<input name="lote" required value={lote} onChange={(ev) => mudarLote(ev.target.value)} list="lotes-vacina" autoComplete="off" className={campo} /><datalist id="lotes-vacina">{lotesDoImuno.map((l) => <option key={`${l.lote}${l.validade}`} value={l.lote}>{l.validade ? `val. ${l.validade.split("-").reverse().join("/")}` : ""}</option>)}</datalist></label>
      <label className={rotulo}>Data de aplicação<input name="aplicadaEm" type="date" required className={campo} /></label>
      <label className={rotulo}>Próxima dose (aprazamento)<input name="proximaDose" type="date" className={campo} /></label>
      <label className={rotulo}>Turno<select name="turno" defaultValue="" className={campo}><option value="">—</option><option value="1">Manhã</option><option value="2">Tarde</option><option value="3">Noite</option></select></label>
      <label className={rotulo}>CID-10 de indicação (opcional)<input name="cid10Indicacao" className={campo} placeholder="Ex.: B18" /></label>
      <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="doseRepetida" />Dose repetida</label>
      <details className="sm:col-span-2 rounded-xl bg-black/[.04] p-3 text-[14px]">
        <summary className="cursor-pointer text-muted">Dados para envio à RNDS (obrigatórios fora do modo de teste)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={rotulo}>Fabricante{escolha("fabricante", cat.fabricantes, false, fab, setFab)}</label>
          <label className={rotulo}>Validade do lote<input name="validadeLote" type="date" value={validade} onChange={(ev) => setValidade(ev.target.value)} className={campo} /></label>
          <label className={rotulo}>Estratégia de vacinação{escolha("estrategia", cat.estrategias)}</label>
          <label className={rotulo}>Grupo de atendimento{escolha("grupoAtendimento", cat.grupos)}</label>
          <label className={rotulo}>Local de aplicação{escolha("localAplicacao", cat.locais)}</label>
          <label className={rotulo}>Via de administração{escolha("viaAdministracao", cat.vias)}</label>
          <label className={rotulo}>Condição maternal (código)<input name="condicaoMaternal" className={campo} /></label>
        </div>
      </details>
      <div className="sm:col-span-2 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>{p ? "Registrando…" : "Registrar dose"}</button></div>
    </form>
  );
}

// Domínio LEDI "vigilância em saúde bucal" (códigos 1–6 aceitos pelo PEC de treinamento; conferir os rótulos no domínio oficial).
const VIGILANCIA_BUCAL: [number, string][] = [[1, "Abscesso dentoalveolar"], [2, "Alteração de tecidos moles"], [3, "Dor de dente"], [4, "Fendas/fissuras lábio-palatinas"], [5, "Fluorose dentária moderada ou severa"], [6, "Traumatismo dentoalveolar"]];

export function FormAtendimento({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(atender, {});
  const area = `${campo} min-h-20`;
  return (
    <form action={acao} className="grid gap-3" aria-label="Novo atendimento">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>S — Subjetivo (queixa, história)<textarea name="subjetivo" className={area} /></label>
      <label className={rotulo}>O — Objetivo (exame físico, sinais vitais)<textarea name="objetivo" className={area} /></label>
      <label className={rotulo}>A — Avaliação<textarea name="avaliacao" className={area} /></label>
      <label className={rotulo}>P — Plano (conduta)<textarea name="plano" className={area} /></label>
      <div className="flex flex-wrap gap-3">
        <label className={rotulo}>CID-10 (opcional)<input name="cid10" className={`${campo} sm:w-40`} placeholder="Ex.: R51" /></label>
        <label className={rotulo}>Outros CIDs (opcional)<input name="cidsAdicionais" className={`${campo} sm:w-56`} placeholder="Ex.: I10, E11" /></label>
        <label className={rotulo}>CIAP-2 (opcional)<input name="ciaps" className={`${campo} sm:w-48`} placeholder="Ex.: A04, K86" /></label>
        <label className={rotulo}>Procedimento SIGTAP (faturamento)<input name="procedimento" inputMode="numeric" className={`${campo} sm:w-56`} placeholder="Em branco: o sistema usa o padrão da unidade" /></label>
        <label className={rotulo}>Conduta (e-SUS)<select name="condutaEsus" defaultValue="" className={`${campo} sm:w-64`}><option value="">Selecione…</option><option value="5">Alta do episódio</option><option value="1">Retorno para consulta agendada</option><option value="2">Retorno para cuidado continuado</option><option value="3">Agendamento para grupos</option><option value="4">Agendamento para NASF</option></select></label>
        <label className={rotulo}>Outros procedimentos (opcional)<input name="procedimentosAdicionais" className={`${campo} sm:w-64`} placeholder="Ex.: 0214010015, 0301100039" /></label>
      </div>
      <details className="rounded-2xl bg-black/[.03] p-3">
        <summary className="cursor-pointer text-[15px] font-medium">Odontologia (só para atendimento de dentista)</summary>
        <fieldset className="mt-3 grid gap-1"><legend className="text-[13px] text-black/60">Vigilância em saúde bucal</legend>
          {VIGILANCIA_BUCAL.map(([c, n]) => <label key={c} className="flex items-center gap-2 text-[15px]"><input type="checkbox" name="vigilanciaBucal" value={c} />{n}</label>)}
        </fieldset>
        <div className="mt-3 flex gap-6 text-[15px]"><label className="flex items-center gap-2"><input type="checkbox" name="gestante" />Paciente gestante</label><label className="flex items-center gap-2"><input type="checkbox" name="necessidadesEspeciais" />Necessidades especiais</label></div>
        <label className={`${rotulo} mt-3`}>Encaminhamento odontológico (código e-SUS, 1–10)<input name="encaminhamentosOdonto" inputMode="numeric" className={`${campo} sm:w-40`} placeholder="Ex.: 2" /></label>
      </details>
      <Msg e={e} />
      <div className="flex gap-2">
        <button name="intent" value="finalizar" disabled={p} className={botao}>Finalizar atendimento</button>
        <button name="intent" value="rascunho" disabled={p} className="rounded-full bg-black/[.06] px-5 py-2.5 text-[15px] disabled:opacity-60">Salvar rascunho</button>
      </div>
    </form>
  );
}

export function FormReceita({ cidadaoId, produtos = [] }: { cidadaoId: string; produtos?: string[] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(receitar, {});
  return (
    <form action={acao} className="grid gap-3" aria-label="Nova receita">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <datalist id="produtos-estoque">{produtos.map((n) => <option key={n} value={n} />)}</datalist>
      {[0, 1, 2].map((i) => (
        <div key={i} className="grid gap-2 rounded-2xl bg-black/[.03] p-3 sm:grid-cols-[2fr_1fr_2fr_6rem]">
          <label className={rotulo}>Medicamento{i === 0 ? " *" : ""}<input name="medicamento" list="produtos-estoque" className={campo} placeholder="Ex.: Dipirona" /></label>
          <label className={rotulo}>Concentração<input name="concentracao" className={campo} placeholder="500 mg" /></label>
          <label className={rotulo}>Posologia<input name="posologia" className={campo} placeholder="1 cp a cada 6 h" /></label>
          <label className={rotulo}>Qtd.<input name="quantidade" inputMode="numeric" className={campo} /></label>
          <label className={`${rotulo} sm:col-span-2`}>Via de administração<input name="viaAdministracao" list="vias-adm" className={campo} placeholder="Oral" /></label>
          <label className={`${rotulo} sm:col-span-2`}>Frequência / duração<input name="frequenciaDuracao" className={campo} placeholder="8/8 h por 7 dias" /></label>
        </div>))}
      <datalist id="vias-adm">{["Oral", "Intravenosa", "Intramuscular", "Subcutânea", "Tópica", "Inalatória", "Sublingual", "Retal", "Oftálmica", "Nasal"].map((v) => <option key={v} value={v} />)}</datalist>
      <div className="flex flex-wrap items-end gap-4">
        <label className={rotulo}>Validade (dias)<input name="validadeDias" inputMode="numeric" defaultValue={30} className={`${campo} sm:w-28`} /></label>
        <label className="flex items-center gap-2 pb-2 text-[15px]"><input type="checkbox" name="usoContinuo" />Uso contínuo</label>
        <label className={rotulo}>Tipo de receita<select name="tipo" defaultValue="" className={`${campo} sm:w-56`}><option value="">Automático (controle especial se houver controlado)</option>{Object.entries(TIPOS_RECEITA).map(([k, t]) => <option key={k} value={k}>{t.nome}</option>)}</select></label>
      </div>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Emitir receita</button></div>
    </form>
  );
}

const MEDIDAS: [string, string, string][] = [
  ["pesoKg", "Peso (kg)", "70,5"], ["alturaCm", "Altura (cm)", "170"], ["temperaturaC", "Temp. (°C)", "36,5"], ["paSistolica", "PA sistólica", "120"], ["paDiastolica", "PA diastólica", "80"],
  ["frequenciaCardiaca", "FC (bpm)", "72"], ["frequenciaRespiratoria", "FR (irpm)", "16"], ["saturacaoO2", "SpO₂ (%)", "98"], ["glicemia", "Glicemia (mg/dL)", "100"], ["perimetroCefalicoCm", "Perím. cefálico (cm)", ""], ["cinturaCm", "Cintura (cm)", ""], ["quadrilCm", "Quadril (cm)", ""], ["reguaDor", "Régua de dor (0-10)", "0"],
];
export type ProtocoloUI = { codigo: string; nome: string; cores: Record<string, string[]> };
const ORDEM_COR = ["EMERGENCIA", "MUITO_URGENTE", "URGENTE", "POUCO_URGENTE", "NORMAL"] as const;
const NOME_COR: Record<string, string> = { EMERGENCIA: "Emergência", MUITO_URGENTE: "Muito urgente", URGENTE: "Urgente", POUCO_URGENTE: "Pouco urgente", NORMAL: "Normal" };
const COR_CSS: Record<string, string> = { EMERGENCIA: "#d00000", MUITO_URGENTE: "#f59e0b", URGENTE: "#b59a00", POUCO_URGENTE: "#2f9e44", NORMAL: "#3b6fd4" };

/** Sinais vitais e antropometria; com o protocolo de classificação (SIGSS): escolhe-se a queixa, marcam-se os discriminadores e a cor mais grave marcada vira a sugestão de risco (o enfermeiro pode alterar). */
export function FormTriagem({ cidadaoId, protocolos = [] }: { cidadaoId: string; protocolos?: ProtocoloUI[] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(triar, {});
  const [cod, setCod] = useState("");
  const [marcados, setMarcados] = useState<Record<string, boolean>>({});
  const [risco, setRisco] = useState("");
  const proto = protocolos.find((x) => x.codigo === cod);
  const marcar = (cor: string, texto: string, on: boolean) => {
    const novo = { ...marcados, [texto]: on };
    setMarcados(novo);
    const graves = ORDEM_COR.filter((c) => (proto?.cores[c] ?? []).some((t) => novo[t]));
    if (graves.length && (!risco || ORDEM_COR.indexOf(risco as never) > ORDEM_COR.indexOf(graves[0]))) setRisco(graves[0]); // sugere a mais grave; nunca rebaixa o que o enfermeiro escolheu mais grave
    void cor;
  };
  return (
    <form action={acao} className="grid gap-3" aria-label="Sinais vitais e antropometria">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {MEDIDAS.map(([n, r, ph]) => <label key={n} className={rotulo}>{r}<input name={n} inputMode="decimal" className={campo} placeholder={ph} /></label>)}
      </div>
      <label className={`${rotulo} sm:w-64`}>Tipo da glicemia<select name="glicemiaTipo" defaultValue="" className={campo}><option value="">Não informado</option><option value="0">Jejum</option><option value="1">Pós-prandial</option><option value="2">Pré-prandial</option><option value="3">Não especificado</option></select></label>
      {protocolos.length > 0 && (
        <div className="grid gap-2 rounded-2xl bg-black/[.03] p-3">
          <label className={rotulo}>Protocolo de classificação (queixa)<select name="protocoloCodigo" value={cod} onChange={(ev) => { setCod(ev.target.value); setMarcados({}); }} className={campo}><option value="">Sem protocolo</option>{protocolos.map((x) => <option key={x.codigo} value={x.codigo}>{x.nome}</option>)}</select></label>
          {proto && ORDEM_COR.map((c) => (proto.cores[c] ?? []).length > 0 && (
            <fieldset key={c}><legend className="text-[13px] font-semibold" style={{ color: COR_CSS[c] }}>{NOME_COR[c]}</legend>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">{(proto.cores[c] ?? []).map((t) => <label key={t} className="flex items-center gap-1"><input type="checkbox" name="discriminador" value={t} checked={!!marcados[t]} onChange={(ev) => marcar(c, t, ev.target.checked)} />{t}</label>)}</div></fieldset>))}
        </div>)}
      <label className={rotulo}>Classificação de risco<select name="risco" value={risco} onChange={(ev) => setRisco(ev.target.value)} className={campo}><option value="">Não classificar</option>{ORDEM_COR.map((c) => <option key={c} value={c}>{NOME_COR[c]}</option>)}</select></label>
      <label className={rotulo}>Observação<input name="observacao" className={campo} /></label>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Registrar medidas</button></div>
    </form>
  );
}

export function FormPlanoOdonto({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(planejarOdonto, {});
  return (
    <form action={acao} className="grid gap-3" aria-label="Plano de tratamento odontológico">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="grid gap-2 rounded-2xl bg-black/[.03] p-3 sm:grid-cols-[2fr_1fr_1fr_1fr_2fr]">
          <label className={rotulo}>Procedimento SIGTAP{i === 0 ? " *" : ""}<input name="procedimento" inputMode="numeric" className={campo} placeholder="0307010023" /></label>
          <label className={rotulo}>Dente (FDI)<input name="dente" inputMode="numeric" className={campo} placeholder="16" /></label>
          <label className={rotulo}>Face<input name="face" maxLength={1} className={campo} placeholder="O" /></label>
          <label className={rotulo}>Sextante<select name="sextante" defaultValue="" className={campo}><option value="">—</option>{["S1", "S2", "S3", "S4", "S5", "S6"].map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
          <label className={rotulo}>Data prevista<input name="dataPrevista" type="date" className={campo} /></label>
        </div>))}
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Criar plano</button></div>
    </form>
  );
}

export function FormDente({ cidadaoId, planos }: { cidadaoId: string; planos: { id: string; rotulo: string }[] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(marcarDente, {});
  return (
    <form action={acao} className="grid gap-3" aria-label="Odontograma">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="flex flex-wrap gap-3">
        <label className={rotulo}>Plano<select name="planoId" className={campo}>{planos.map((x) => <option key={x.id} value={x.id}>{x.rotulo}</option>)}</select></label>
        <label className={rotulo}>Dente (FDI)<input name="dente" inputMode="numeric" required className={campo} placeholder="16" /></label>
      </div>
      <fieldset className="grid gap-1 sm:grid-cols-2"><legend className="mb-1 text-[13px] text-black/60">Achados (sem nenhum marcado, o dente volta a presente e sem achado)</legend>
        {([["ausente", "Ausente"], ["extraido", "Extraído"], ["extracaoPrevista", "Extração prevista"], ["raioX", "Com raio-X"], ["sulcoPigmentado", "Sulco pigmentado"]] as const).map(([k, r]) => <label key={k} className="flex items-center gap-2 text-[15px]"><input type="checkbox" name={k} />{r}</label>)}
      </fieldset>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Salvar dente</button></div>
    </form>
  );
}

export function FormVisita({ cidadaoId, motivos }: { cidadaoId: string; motivos: [string, string][] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(visitar, {});
  return (
    <form action={acao} className="grid gap-3" aria-label="Visita domiciliar">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="flex flex-wrap gap-3">
        <label className={rotulo}>Data<input name="dataVisita" type="date" className={campo} /></label>
        <label className={rotulo}>Turno<select name="turno" className={campo}><option value="">—</option><option value="1">Manhã</option><option value="2">Tarde</option><option value="3">Noite</option></select></label>
        <label className={rotulo}>Desfecho<select name="desfecho" className={campo} defaultValue="1"><option value="1">Visita realizada</option><option value="2">Visita recusada</option><option value="3">Ausente</option></select></label>
      </div>
      <fieldset className="grid gap-1 sm:grid-cols-2"><legend className="mb-1 text-[13px] text-black/60">Motivos</legend>
        {motivos.map(([c, n]) => <label key={c} className="flex items-center gap-2 text-[15px]"><input type="checkbox" name="motivos" value={c} />{n}</label>)}
      </fieldset>
      <div className="flex flex-wrap items-end gap-3">
        <label className={rotulo}>Hora inicial<input name="horaInicio" type="time" className={campo} /></label>
        <label className={rotulo}>Hora final<input name="horaFim" type="time" className={campo} /></label>
        <label className={rotulo}>Higiene do imóvel<select name="higiene" className={campo}><option value="">—</option><option value="BOA">Boa</option><option value="REGULAR">Regular</option><option value="RUIM">Ruim</option></select></label>
        <label className={rotulo}>Conservação<select name="conservacao" className={campo}><option value="">—</option><option value="BOA">Boa</option><option value="REGULAR">Regular</option><option value="RUIM">Ruim</option></select></label>
      </div>
      <div className="flex flex-wrap gap-5 text-[15px]">
        <label className="flex items-center gap-2"><input type="checkbox" name="riscoDengue" />Risco de dengue</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="novaConstrucao" />Nova construção</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="compartilhada" />Visita compartilhada com outro profissional</label>
      </div>
      <label className={rotulo}>Observação<input name="observacao" className={campo} /></label>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Registrar visita</button></div>
    </form>
  );
}

export function FormRegistroEnfermagem({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(registrarEnf, {});
  return (
    <form action={acao} className="grid gap-3" aria-label="Registro de enfermagem">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Evolução / observações de enfermagem<textarea name="texto" className={`${campo} min-h-20`} /></label>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Salvar registro</button></div>
    </form>
  );
}

export function FormMedicacao({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(medicar, {});
  return (
    <form action={acao} className="grid gap-3" aria-label="Prescrever medicação">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="grid gap-2 sm:grid-cols-[2fr_2fr_1fr]">
        <label className={rotulo}>Medicamento<input name="medicamento" className={campo} /></label>
        <label className={rotulo}>Posologia<input name="posologia" className={campo} placeholder="1 amp. a cada 6 h" /></label>
        <label className={rotulo}>Via<input name="via" className={campo} placeholder="IV" /></label>
      </div>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Prescrever</button></div>
    </form>
  );
}

/** Etnia (só para raça/cor indígena): lista do catálogo do SIGSS. */
function CampoEtnia({ etnias, valor }: { etnias?: { codigo: string; nome: string }[]; valor?: string | null }) {
  if (!etnias?.length) return null;
  return <label className={rotulo}>Etnia (somente raça/cor indígena)<select name="etnia" defaultValue={valor ?? ""} className={campo}><option value="">—</option>{etnias.map((e) => <option key={e.codigo} value={e.codigo}>{e.nome}</option>)}</select></label>;
}

export function FormContato({ id, c, etnias }: { id: string; c: Contato; etnias?: { codigo: string; nome: string }[] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(salvarContato, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-2" aria-label="Contato e endereço">
      <input type="hidden" name="id" value={id} />
      <label className={rotulo}>Telefone (com DDD)<input name="telefone" inputMode="tel" defaultValue={c?.telefone ?? ""} className={campo} /></label>
      <label className={rotulo}>E-mail<input name="email" type="email" defaultValue={c?.email ?? ""} className={campo} /></label>
      <label className={rotulo}>CEP<input name="cep" inputMode="numeric" defaultValue={c?.cep ?? ""} className={campo} /></label>
      <label className={rotulo}>Logradouro<input name="logradouro" defaultValue={c?.logradouro ?? ""} className={campo} /></label>
      <label className={rotulo}>Número<input name="numero" defaultValue={c?.numero ?? ""} className={campo} /></label>
      <label className={rotulo}>Complemento<input name="complemento" defaultValue={c?.complemento ?? ""} className={campo} /></label>
      <label className={rotulo}>Bairro<input name="bairro" defaultValue={c?.bairro ?? ""} className={campo} /></label>
      <label className={rotulo}>Município (código IBGE)<input name="municipioIbge" inputMode="numeric" defaultValue={c?.municipioIbge ?? ""} className={campo} /></label>
      <label className={rotulo}>UF<input name="uf" maxLength={2} defaultValue={c?.uf ?? ""} className={campo} /></label>
      <label className={rotulo}>Raça/cor<select name="racaCor" defaultValue={c?.racaCor ?? ""} className={campo}><option value="">Não informada</option><option value="1">Branca</option><option value="2">Preta</option><option value="3">Parda</option><option value="4">Amarela</option><option value="5">Indígena</option></select></label>
      <CampoEtnia etnias={etnias} valor={c?.etnia} />
      <label className={rotulo}>Nacionalidade<select name="nacionalidade" defaultValue={c?.nacionalidade ?? ""} className={campo}><option value="">Não informada</option><option value="1">Brasileira</option><option value="2">Naturalizada</option><option value="3">Estrangeira</option></select></label>
      <label className={rotulo}>Nome do pai<input name="nomePai" defaultValue={c?.nomePai ?? ""} className={campo} /></label>
      <div className="sm:col-span-2 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Salvar contato</button></div>
    </form>
  );
}

export function FormAnexo({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(anexar, {});
  return (
    <form action={acao} className="grid gap-3" aria-label="Anexar documento">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Arquivo (PDF, JPG ou PNG, até 10 MB)<input type="file" name="arquivo" required accept=".pdf,.jpg,.jpeg,.png" className={campo} /></label>
      <label className={rotulo}>Descrição<input name="descricao" maxLength={300} className={campo} /></label>
      <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" name="restrito" />Restrito (só quem escreve no prontuário vê)</label>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Anexar</button></div>
    </form>
  );
}

export function FormProcedimento({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(registrarProcedimento, {});
  return (
    <form action={acao} className="grid gap-3" aria-label="Procedimento realizado">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <div className="flex flex-wrap gap-3">
        <label className={rotulo}>Procedimento SIGTAP *<input name="procedimento" inputMode="numeric" required className={`${campo} sm:w-56`} placeholder="Ex.: 0214010015 (glicemia capilar)" /></label>
        <label className={rotulo}>Quantidade<input name="quantidade" inputMode="numeric" defaultValue="1" className={`${campo} sm:w-24`} /></label>
      </div>
      <Msg e={e} />
      <div><button disabled={p} className={botao}>Registrar procedimento</button></div>
    </form>
  );
}

export function FormAtestado({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(atestar, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-3" aria-label="Emitir atestado">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Tipo
        <select name="tipo" defaultValue="AFASTAMENTO" className={campo}>
          <optgroup label="Tipos de atestados"><option value="AFASTAMENTO">Afastamento</option><option value="LICENCA_MATERNIDADE">Licença-maternidade</option><option value="SANIDADE">Sanidade física e mental</option><option value="ISOLAMENTO">Isolamento</option></optgroup>
          <optgroup label="Tipos de declarações"><option value="COMPARECIMENTO">Comparecimento</option></optgroup>
        </select></label>
      <label className={rotulo}>Dias (afastamento, isolamento ou 120/180 na maternidade)<input name="dias" inputMode="numeric" className={campo} /></label>
      <label className={rotulo}>Data inicial<input name="dataInicial" type="date" className={campo} /></label>
      <label className={rotulo}>Hora inicial (comparecimento)<input name="horaInicial" type="time" className={campo} /></label>
      <label className={rotulo}>Hora final<input name="horaFinal" type="time" className={campo} /></label>
      <label className={rotulo}>Acompanhante (comparecimento)<input name="acompanhante" className={campo} /></label>
      <label className={rotulo}>Sanidade<select name="apto" defaultValue="" className={campo}><option value="">—</option><option value="true">Apto</option><option value="false">Inapto</option></select></label>
      <label className={rotulo}>CID (opcional)<input name="cid" className={campo} placeholder="J11" /></label>
      <label className="flex items-center gap-2 pt-7 text-[15px]"><input type="checkbox" name="mostrarCid" />Mostrar o CID no documento</label>
      <label className={`${rotulo} sm:col-span-3`}>Observação<input name="observacao" className={campo} /></label>
      <div className="sm:col-span-3 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Emitir atestado</button></div>
    </form>
  );
}

export function FormProblema({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(problemar, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-3" aria-label="Registrar problema ou condição">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={`${rotulo} sm:col-span-3`}>Problema / condição<input name="descricao" required className={campo} placeholder="Ex.: Hipertensão arterial" /></label>
      <label className={rotulo}>CID-10<input name="cid10" className={campo} /></label>
      <label className={rotulo}>CIAP-2<input name="ciap" className={campo} placeholder="K86" /></label>
      <label className={rotulo}>Situação<select name="situacao" defaultValue="ATIVO" className={campo}><option value="ATIVO">Ativo</option><option value="LATENTE">Latente</option><option value="RESOLVIDO">Resolvido</option></select></label>
      <label className={rotulo}>Início<input name="inicioEm" type="date" className={campo} /></label>
      <label className={`${rotulo} sm:col-span-2`}>Observação<input name="observacao" className={campo} /></label>
      <div className="sm:col-span-3 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Registrar problema</button></div>
    </form>
  );
}

export function FormRiscoBucal({ cidadaoId, criterios }: { cidadaoId: string; criterios: readonly (readonly [string, string])[] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(riscoBucal, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-3" aria-label="Estratificação de risco em saúde bucal">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      {BLOCOS_BUCAL.map((b) => (
        <fieldset key={b.titulo} className="contents">
          <legend className="sm:col-span-3 mt-1 text-[14px] font-semibold">{b.titulo}</legend>
          {criterios.filter(([k]) => b.chaves.includes(k)).map(([k, nome]) => (
            <label key={k} className={rotulo}>{nome}<select name={k} defaultValue="0" className={campo}>{[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n} ponto{n === 1 ? "" : "s"}</option>)}</select></label>))}
        </fieldset>))}
      <div className="sm:col-span-3 space-y-2"><p className="text-[13px] text-muted">Informe os pontos de cada resposta (0 a 3), como no SIGSS; o texto de cada opção não consta no backup, então confira com a ficha impressa. O total e a classe (baixo, médio, alto) são calculados ao salvar.</p><Msg e={e} /><button disabled={p} className={botao}>Registrar estratificação</button></div>
    </form>
  );
}

/** Marcadores de consumo alimentar: as perguntas da faixa etária do paciente (todas obrigatórias, como no PEC); subperguntas aparecem quando a pergunta de origem é "Sim". */
export function FormConsumoAlimentar({ cidadaoId, faixa, hoje }: { cidadaoId: string; faixa: Faixa; hoje: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(registrarConsumo, {});
  const [sim, setSim] = useState<Record<number, boolean>>({});
  return (
    <form action={acao} className="space-y-3" aria-label="Marcadores de consumo alimentar">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Data<input name="data" type="date" max={hoje} defaultValue={hoje} className={`${campo} sm:w-48`} /></label>
      {PERGUNTAS[faixa].filter((q) => q.seSim === undefined || sim[q.seSim]).map((q) => (
        <fieldset key={q.codigo} className="rounded-xl bg-black/[.04] p-3">
          <legend className="px-1 text-[14px]">{q.texto}</legend>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
            {q.multipla
              ? q.respostas.map((r) => <label key={r} className="flex items-center gap-1"><input type="checkbox" name={`m_${q.codigo}`} value={r} />{REFEICOES[r]}</label>)
              : q.respostas.map((r) => <label key={r} className="flex items-center gap-1"><input type="radio" required name={`p_${q.codigo}`} value={r} onChange={() => setSim((s) => ({ ...s, [q.codigo]: r === 0 }))} />{RESPOSTA[r]}</label>)}
          </div>
        </fieldset>))}
      <div className="space-y-2">{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}<button disabled={p} className="rounded-full bg-accent px-5 py-2 text-[14px] text-white disabled:opacity-60">Registrar</button></div>
    </form>
  );
}

export function FormLaudoApac({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(laudarApac, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-4" aria-label="Laudo de APAC">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={`${rotulo} sm:col-span-2`}>Procedimento principal (SIGTAP) *<input name="principal" required inputMode="numeric" maxLength={10} className={campo} /></label>
      <label className={rotulo}>Quantidade<input name="qtdPrincipal" type="number" min={1} max={9999} defaultValue={1} className={campo} /></label>
      <span />
      <fieldset className="sm:col-span-4"><legend className="text-[13px] text-muted">Procedimentos secundários (até 5)</legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-5">{[1, 2, 3, 4, 5].map((i) => <span key={i} className="flex gap-1"><input name={`sec${i}`} inputMode="numeric" maxLength={10} aria-label={`Secundário ${i}`} placeholder="SIGTAP" className={campo} /><input name={`qtd${i}`} type="number" min={1} max={9999} aria-label={`Quantidade do secundário ${i}`} placeholder="Qtd" className={`${campo} w-16`} /></span>)}</div></fieldset>
      <label className={rotulo}>CID principal<input name="cidPrincipal" maxLength={6} className={campo} /></label>
      <label className={rotulo}>CID secundário<input name="cidSecundario" maxLength={6} className={campo} /></label>
      <label className={rotulo}>CID causa associada<input name="cidCausa" maxLength={6} className={campo} /></label>
      <label className={`${rotulo} sm:col-span-4`}>Observação / justificativa<textarea name="observacao" maxLength={2000} rows={3} className={campo} /></label>
      <div className="sm:col-span-4 space-y-2">{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}<button disabled={p} className="rounded-full bg-accent px-5 py-2 text-[14px] text-white disabled:opacity-60">Emitir laudo</button></div>
    </form>
  );
}

export function FormPlanoCuidados({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(planejar, {});
  const t = (n: string, r: string) => <label className={rotulo}>{r}<input name={n} className={campo} /></label>;
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-3" aria-label="Plano de cuidados">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      {t("tipo", "Tipo")}{t("letramentoFuncional", "Letramento funcional")}{t("adesaoTerapeutica", "Adesão terapêutica")}
      {t("capacidadeAutocuidado", "Capacidade de autocuidado")}{t("estagioMotivacional", "Estágio motivacional")}{t("suporteFamiliar", "Suporte familiar")}
      {t("suporteSocial", "Suporte social")}{t("problemasEquipe", "Problemas (equipe)")}{t("problemasPaciente", "Problemas (paciente)")}
      <label className={`${rotulo} sm:col-span-3`}>Considerações<input name="consideracoes" className={campo} /></label>
      <div className="sm:col-span-3 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Registrar plano de cuidados</button></div>
    </form>
  );
}

/** Número do prontuário do paciente nesta unidade (ex.: 46397-0); serve para localizá-lo na busca. */
export function FormProntuario({ cidadaoId, atual }: { cidadaoId: string; atual: string | null }) {
  const [e, acao, p] = useActionState<Estado, FormData>(numeroProntuario, {});
  return (
    <form action={acao} className="mt-3 flex flex-wrap items-end gap-2" aria-label="Número do prontuário">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Nº do prontuário nesta unidade<input name="numero" defaultValue={atual ?? ""} required maxLength={15} inputMode="numeric" pattern="\d[\d\-]*" title="Só dígitos e hífen" className={`${campo} sm:w-48`} /></label>
      <button disabled={p} className={botao}>{atual ? "Alterar" : "Definir"}</button>
      <Msg e={e} />
    </form>
  );
}

/** Bloqueio do cadastro (alerta ao agendar e na ficha) com tipo e observação. */
export function FormBloqueioCadastro({ cidadaoId, tipoAtual, obsAtual }: { cidadaoId: string; tipoAtual: string | null; obsAtual: string | null }) {
  const [e, acao, p] = useActionState<Estado, FormData>(bloqueioCadastro, {});
  return (
    <form action={acao} className="mt-3 flex flex-wrap items-end gap-2" aria-label="Bloqueio do cadastro">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Bloqueio do cadastro<select name="tipo" defaultValue={tipoAtual ?? "CADASTRO_INCOMPLETO"} className={`${campo} sm:w-52`}>{Object.entries(TIPOS_BLOQUEIO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
      <label className={rotulo}>Observação<input name="observacao" defaultValue={obsAtual ?? ""} maxLength={300} className={`${campo} sm:w-72`} /></label>
      <button name="acao" value="bloquear" disabled={p} className={botao}>{tipoAtual ? "Alterar bloqueio" : "Bloquear"}</button>
      {tipoAtual && <button name="acao" value="liberar" disabled={p} className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px] disabled:opacity-60">Liberar</button>}
      <Msg e={e} />
    </form>
  );
}

/** Alergias do paciente: medicamentos, alimentos e outras (texto livre); em branco limpa. */
export function FormAlergias({ cidadaoId, medicamentos, alimentos, outros }: { cidadaoId: string; medicamentos: string | null; alimentos: string | null; outros: string | null }) {
  const [e, acao, p] = useActionState<Estado, FormData>(alergias, {});
  return (
    <form action={acao} className="mt-3 grid gap-2 sm:grid-cols-3" aria-label="Alergias">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Alergia a medicamentos<input name="medicamentos" defaultValue={medicamentos ?? ""} maxLength={300} className={campo} /></label>
      <label className={rotulo}>Alergia a alimentos<input name="alimentos" defaultValue={alimentos ?? ""} maxLength={300} className={campo} /></label>
      <label className={rotulo}>Outras alergias<input name="outros" defaultValue={outros ?? ""} maxLength={300} className={campo} /></label>
      <div className="sm:col-span-3 flex items-center gap-3"><button disabled={p} className={botao}>Salvar alergias</button><Msg e={e} /></div>
    </form>
  );
}

type Dom = { codigo: string; nome: string }[];
export type DadosPessoais = { rg: string | null; rgOrgaoEmissor: string | null; rgUf: string | null; rgEmissaoEm: string | null; pis: string | null; dnv: string | null; estadoCivil: string | null; situacaoFamiliar: string | null; grauInstrucao: string | null; religiao: string | null; ocupacaoCbo: string | null };
const Seletor = ({ nome, rot, lista, valor }: { nome: string; rot: string; lista: Dom; valor: string | null }) => lista.length
  ? <label className={rotulo}>{rot}<select name={nome} defaultValue={valor ?? ""} className={campo}><option value="">Não informado</option>{lista.map((x) => <option key={x.codigo} value={x.codigo}>{x.nome}</option>)}</select></label>
  : <label className={rotulo}>{rot}<input name={nome} defaultValue={valor ?? ""} maxLength={10} className={campo} /></label>;

/** Documentos e dados sociais: RG (órgão, UF, emissão), PIS, nascido vivo, estado civil, grau de instrução, religião e ocupação (CBO). Campo em branco limpa. */
export function FormDadosPessoais({ id, d, doms }: { id: string; d: DadosPessoais; doms: { estadoCivil: Dom; grauInstrucao: Dom; orgaoEmissor: Dom; religiao: Dom; situacaoFamiliar: Dom } }) {
  const [e, acao, p] = useActionState<Estado, FormData>(dadosPessoais, {});
  return (
    <form action={acao} className="mt-3 grid gap-2 sm:grid-cols-4" aria-label="Documentos e dados sociais">
      <input type="hidden" name="id" value={id} />
      <label className={rotulo}>RG<input name="rg" maxLength={20} defaultValue={d.rg ?? ""} className={campo} /></label>
      <Seletor nome="rgOrgaoEmissor" rot="Órgão emissor" lista={doms.orgaoEmissor} valor={d.rgOrgaoEmissor} />
      <label className={rotulo}>UF do RG<input name="rgUf" maxLength={2} defaultValue={d.rgUf ?? ""} className={campo} /></label>
      <label className={rotulo}>Emissão do RG<input name="rgEmissaoEm" type="date" defaultValue={d.rgEmissaoEm ?? ""} className={campo} /></label>
      <label className={rotulo}>PIS/PASEP<input name="pis" inputMode="numeric" defaultValue={d.pis ?? ""} className={campo} /></label>
      <label className={rotulo}>Nº da declaração de nascido vivo<input name="dnv" inputMode="numeric" defaultValue={d.dnv ?? ""} className={campo} /></label>
      <Seletor nome="estadoCivil" rot="Estado civil" lista={doms.estadoCivil} valor={d.estadoCivil} />
      <Seletor nome="situacaoFamiliar" rot="Situação familiar" lista={doms.situacaoFamiliar} valor={d.situacaoFamiliar} />
      <Seletor nome="grauInstrucao" rot="Grau de instrução" lista={doms.grauInstrucao} valor={d.grauInstrucao} />
      <Seletor nome="religiao" rot="Religião" lista={doms.religiao} valor={d.religiao} />
      <label className={rotulo}>Ocupação (CBO, 6 dígitos)<input name="ocupacaoCbo" inputMode="numeric" maxLength={6} defaultValue={d.ocupacaoCbo ?? ""} className={campo} /></label>
      <div className="sm:col-span-4 flex items-center gap-3"><button disabled={p} className={botao}>Salvar documentos e dados sociais</button><Msg e={e} /></div>
    </form>
  );
}

/** Foto do cadastro (JPG ou PNG, até 2 MB). */
export function FormFoto({ cidadaoId, tem }: { cidadaoId: string; tem: boolean }) {
  const [e, acao, p] = useActionState<Estado, FormData>(foto, {});
  return (
    <form action={acao} className="mt-3 flex flex-wrap items-end gap-2" aria-label="Foto do cadastro">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Foto (JPG ou PNG, até 2 MB)<input type="file" name="arquivo" accept=".jpg,.jpeg,.png" className={campo} /></label>
      <button name="acao" value="salvar" disabled={p} className={botao}>{tem ? "Trocar foto" : "Salvar foto"}</button>
      {tem && <button name="acao" value="remover" disabled={p} className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px] disabled:opacity-60">Remover</button>}
      <Msg e={e} />
    </form>
  );
}
