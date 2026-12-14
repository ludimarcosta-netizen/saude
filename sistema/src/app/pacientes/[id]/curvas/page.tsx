import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { curvaCrescimento, TIPOS_CURVA, type TipoCurva } from "@/server/curvas";

const CORES = ["#111", "#d00000", "#f59e0b", "#2f9e44", "#f59e0b", "#d00000", "#111"]; // -3 a +3, como no SIGSS
const NOMES = ["-3", "-2", "-1", "0", "+1", "+2", "+3"];
const W = 760, H = 420, ML = 48, MR = 16, MT = 16, MB = 40;

/** Curvas de crescimento (peso, estatura, IMC por idade em meses) com as curvas de -3 a +3 desvios da OMS e as medidas do paciente. */
export default async function Curvas({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tipo?: string }> }) {
  const s = await exigirSessao();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = (await searchParams).tipo;
  const tipo: TipoCurva = t === "estatura" || t === "imc" ? t : "peso";
  const c = await curvaCrescimento(db, comoAtor(s), id, tipo);
  const idadeMax = Math.max(0, ...c.pontos.map((p) => p.mes));
  const xmax = Math.min(c.maxMes, Math.max(24, Math.ceil((idadeMax + 6) / 12) * 12));
  const ref = c.referencia.filter((r) => r[0] <= xmax);
  const vals = [...ref.flatMap((r) => [r[4], r[10]]), ...c.pontos.map((p) => p.valor)];
  const ymin = Math.floor(Math.min(...vals)), ymax = Math.ceil(Math.max(...vals));
  const x = (m: number) => ML + (m / xmax) * (W - ML - MR), y = (v: number) => H - MB - ((v - ymin) / (ymax - ymin || 1)) * (H - MT - MB);
  const linha = (i: number) => ref.map((r, k) => `${k ? "L" : "M"}${x(r[0]).toFixed(1)},${y(r[4 + i]).toFixed(1)}`).join(" ");
  const corPaciente = c.sexo === "F" ? "#e11d8f" : "#1d4ed8";
  const passoX = xmax <= 60 ? 6 : 12;
  return (
    <Shell titulo="Curvas de crescimento">
      <div className="janela">
        <div className="flex flex-wrap items-center gap-4 p-3 text-[12px]">
          <span>Usuário do Serviço: <b>{c.nome}</b></span><span>Data Nasc.: {c.nascimento.split("-").reverse().join("/")}</span><span>Sexo: {c.sexo}</span>
          <Link className="ml-auto text-accent" href={`/pacientes/${id}`}>Voltar ao paciente</Link>
        </div>
        <nav className="flex gap-2 border-t border-hairline px-3 py-2 text-[12px]" aria-label="Tipo de gráfico">
          {(Object.keys(TIPOS_CURVA) as TipoCurva[]).map((k) => <Link key={k} href={`/pacientes/${id}/curvas?tipo=${k}`} className={`rounded-lg border px-3 py-1 ${k === tipo ? "border-accent bg-accent-soft text-accent-hover font-semibold" : "border-hairline bg-card"}`}>{TIPOS_CURVA[k]}</Link>)}
        </nav>
        <div className="overflow-x-auto p-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[820px] bg-white" role="img" aria-label={`Gráfico de ${c.rotulo} de ${c.nome}`}>
            {Array.from({ length: Math.floor(xmax / passoX) + 1 }, (_, i) => i * passoX).map((m) => <g key={m}><line x1={x(m)} x2={x(m)} y1={MT} y2={H - MB} stroke="#e5e5ea" /><text x={x(m)} y={H - MB + 14} fontSize="10" textAnchor="middle">{m}</text></g>)}
            {Array.from({ length: 6 }, (_, i) => ymin + ((ymax - ymin) * i) / 5).map((v) => <g key={v}><line x1={ML} x2={W - MR} y1={y(v)} y2={y(v)} stroke="#e5e5ea" /><text x={ML - 4} y={y(v) + 3} fontSize="10" textAnchor="end">{Math.round(v * 10) / 10}</text></g>)}
            {CORES.map((cor, i) => <path key={i} d={linha(i)} fill="none" stroke={cor} strokeWidth={i === 3 ? 2 : 1} strokeDasharray={i === 3 ? undefined : "4 2"}><title>{NOMES[i]} DP</title></path>)}
            {c.pontos.length > 1 && <path d={c.pontos.map((p, k) => `${k ? "L" : "M"}${x(p.mes).toFixed(1)},${y(p.valor).toFixed(1)}`).join(" ")} fill="none" stroke={corPaciente} strokeWidth={2} />}
            {c.pontos.map((p, k) => <circle key={k} cx={x(p.mes)} cy={y(p.valor)} r={4} fill={corPaciente}><title>{`${p.valor} aos ${p.mes} meses (z = ${p.z})`}</title></circle>)}
            <text x={(ML + W - MR) / 2} y={H - 6} fontSize="11" textAnchor="middle">Idade (meses)</text>
          </svg>
          <p className="mt-1 flex flex-wrap gap-3 text-[11px]">{CORES.map((cor, i) => <span key={i}><span className="inline-block h-0.5 w-5 align-middle" style={{ background: cor }} /> {NOMES[i]} DP</span>)}</p>
          {c.sexoAssumido && <p role="status" className="mt-2 text-[12px] text-bad">Sexo não informado como M ou F: usada a curva masculina como aproximação.</p>}
          {c.pontos.length === 0 && <p className="mt-3 text-[13px] text-muted">Nenhuma medida deste paciente dentro da faixa de idade da referência (até {c.maxMes} meses).</p>}
          {c.pontos.length > 0 && (
            <table className="mt-3 w-full max-w-[820px] border-collapse text-[12px]">
              <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className="border-b border-hairline px-3 py-2">Data</th><th className="border-b border-hairline px-3 py-2">Idade (meses)</th><th className="border-b border-hairline px-3 py-2">Valor</th><th className="border-b border-hairline px-3 py-2">Escore Z</th><th className="border-b border-hairline px-3 py-2">Classificação</th></tr></thead>
              <tbody>{[...c.pontos].reverse().map((p, k) => <tr key={k} className="border-b border-hairline"><td className="px-1 tabular-nums">{p.em.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td><td className="px-1 tabular-nums">{p.mes}</td><td className="px-1 tabular-nums">{p.valor}</td><td className="px-1 tabular-nums">{p.z}</td><td className="px-1">{p.classe}</td></tr>)}</tbody>
            </table>)}
          <p className="mt-3 text-[11px] text-muted">Referência: {c.fonte}. Apoio à avaliação; a interpretação clínica é do profissional.</p>
        </div>
      </div>
    </Shell>
  );
}
