"use client";
import { useEffect, useRef, useState } from "react";
import { inputCls } from "./primitives";

function useDebouncedFetch<T>(urlBuilder: (q: string) => string, termo: string, ativo: boolean) {
  const [itens, setItens] = useState<T[]>([]);
  const [carregando, setCarregando] = useState(false);
  const pronto = ativo && termo.trim().length >= 2;

  useEffect(() => {
    const q = termo.trim();
    if (!ativo || q.length < 2) {
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setCarregando(true);
      try {
        const res = await fetch(urlBuilder(q), { signal: ctrl.signal });
        if (!res.ok) return;
        const dados = (await res.json()) as T[];
        setItens(dados);
      } catch {
        // abortado ou rede indisponível
      } finally {
        setCarregando(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [termo, ativo, urlBuilder]);

  return { itens: pronto ? itens : [], carregando: pronto && carregando };
}

export type PacienteItem = { id: string; nome: string; nascimento: string; cpf: string | null; cns: string | null; nomeMae: string | null };

export function SeletorPaciente({
  name = "cidadaoId",
  modo = "id",
  required = false,
  placeholder = "Digite nome, CPF ou CNS…",
  valorInicial = "",
  onSelecionar,
  className = "",
}: {
  name?: string;
  modo?: "id" | "busca";
  required?: boolean;
  placeholder?: string;
  valorInicial?: string;
  onSelecionar?: (p: PacienteItem | null) => void;
  className?: string;
}) {
  const [termo, setTermo] = useState(valorInicial);
  const [selecionado, setSelecionado] = useState<PacienteItem | null>(null);
  const [aberto, setAberto] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const { itens, carregando } = useDebouncedFetch<PacienteItem>((q) => `/api/pacientes?q=${encodeURIComponent(q)}`, termo, aberto);

  useEffect(() => {
    const fora = (ev: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(ev.target as Node)) setAberto(false);
    };
    const form = boxRef.current?.closest("form");
    const aoResetar = () => {
      setTermo(valorInicial);
      setSelecionado(null);
      setAberto(false);
      onSelecionar?.(null);
    };
    document.addEventListener("mousedown", fora);
    form?.addEventListener("reset", aoResetar);
    return () => {
      document.removeEventListener("mousedown", fora);
      form?.removeEventListener("reset", aoResetar);
    };
  }, [valorInicial, onSelecionar]);

  const valorBusca = selecionado ? (selecionado.cpf ?? selecionado.cns ?? selecionado.nome) : termo;

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      {modo === "id" && <input type="hidden" name={name} value={selecionado?.id ?? ""} required={required} />}
      {modo === "busca" && <input type="hidden" name={name} value={valorBusca} />}
      <input
        type="text"
        value={termo}
        required={required && (modo === "busca" || !selecionado)}
        placeholder={placeholder}
        autoComplete="off"
        className={inputCls}
        onFocus={() => setAberto(true)}
        onChange={(ev) => {
          setTermo(ev.target.value);
          setSelecionado(null);
          setAberto(true);
          onSelecionar?.(null);
        }}
      />
      {selecionado && (
        <div className="mt-1 flex items-center justify-between gap-2 text-[12px] text-accent-hover">
          <span>
            Selecionado: <b>{selecionado.nome}</b> ({selecionado.nascimento})
          </span>
          <button
            type="button"
            onClick={() => {
              setSelecionado(null);
              setTermo("");
              onSelecionar?.(null);
            }}
            className="text-muted underline hover:text-ink"
          >
            limpar
          </button>
        </div>
      )}
      {aberto && termo.trim().length >= 2 && (itens.length > 0 || carregando) && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-hairline bg-card py-1 shadow-lg"
        >
          {carregando && itens.length === 0 && <li className="px-3 py-2 text-[12px] text-muted">Buscando…</li>}
          {itens.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] hover:bg-surface-soft"
                onClick={() => {
                  setSelecionado(p);
                  setTermo(p.nome);
                  setAberto(false);
                  onSelecionar?.(p);
                }}
              >
                <span>
                  <span className="font-medium text-ink">{p.nome}</span>
                  <span className="block text-[11px] text-muted">
                    Nasc. {p.nascimento}
                    {p.nomeMae ? ` · Mãe: ${p.nomeMae}` : ""}
                  </span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-muted">
                  {p.cpf ?? p.cns ?? ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type SigtapItem = { codigo: string; nome: string };

export function SeletorSigtap({
  name = "procedimento",
  required = false,
  placeholder = "Código SIGTAP ou nome do procedimento…",
  defaultValue = "",
  className = "",
}: {
  name?: string;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  className?: string;
}) {
  const [valor, setValor] = useState(defaultValue);
  const [nomeSel, setNomeSel] = useState("");
  const [aberto, setAberto] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const { itens, carregando } = useDebouncedFetch<SigtapItem>((q) => `/api/sigtap?q=${encodeURIComponent(q)}`, valor, aberto);

  useEffect(() => {
    const fora = (ev: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(ev.target as Node)) setAberto(false);
    };
    const form = boxRef.current?.closest("form");
    const aoResetar = () => {
      setValor(defaultValue);
      setNomeSel("");
      setAberto(false);
    };
    document.addEventListener("mousedown", fora);
    form?.addEventListener("reset", aoResetar);
    return () => {
      document.removeEventListener("mousedown", fora);
      form?.removeEventListener("reset", aoResetar);
    };
  }, [defaultValue]);

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <input
        name={name}
        value={valor}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        className={`${inputCls} font-mono`}
        onFocus={() => setAberto(true)}
        onChange={(ev) => {
          setValor(ev.target.value);
          setNomeSel("");
          setAberto(true);
        }}
      />
      {nomeSel && <p className="mt-1 text-[11px] text-muted">{nomeSel}</p>}
      {aberto && valor.trim().length >= 2 && (itens.length > 0 || carregando) && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-hairline bg-card py-1 shadow-lg"
        >
          {carregando && itens.length === 0 && <li className="px-3 py-2 text-[12px] text-muted">Buscando…</li>}
          {itens.map((i) => (
            <li key={i.codigo}>
              <button
                type="button"
                className="flex w-full items-start gap-2 px-3 py-2 text-left text-[13px] hover:bg-surface-soft"
                onClick={() => {
                  setValor(i.codigo);
                  setNomeSel(i.nome);
                  setAberto(false);
                }}
              >
                <span className="shrink-0 font-mono text-[12px] font-medium text-accent">{i.codigo}</span>
                <span className="text-ink">{i.nome}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type ProdutoItem = { id: string; nome: string; concentracao: string | null; unidade: string; controlado: boolean };

export function SeletorProduto({
  name = "produtoId",
  modo = "id",
  required = false,
  placeholder = "Buscar medicamento ou insumo…",
  defaultValue = "",
  onSelecionarNome,
  className = "",
}: {
  name?: string;
  modo?: "id" | "nome";
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  onSelecionarNome?: (nomeCompleto: string) => void;
  className?: string;
}) {
  const [termo, setTermo] = useState(defaultValue);
  const [selId, setSelId] = useState("");
  const [aberto, setAberto] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const { itens, carregando } = useDebouncedFetch<ProdutoItem>((q) => `/api/produtos?q=${encodeURIComponent(q)}`, termo, aberto);

  useEffect(() => {
    const fora = (ev: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(ev.target as Node)) setAberto(false);
    };
    const form = boxRef.current?.closest("form");
    const aoResetar = () => {
      setTermo(defaultValue);
      setSelId("");
      setAberto(false);
    };
    document.addEventListener("mousedown", fora);
    form?.addEventListener("reset", aoResetar);
    return () => {
      document.removeEventListener("mousedown", fora);
      form?.removeEventListener("reset", aoResetar);
    };
  }, [defaultValue]);

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      {modo === "id" && <input type="hidden" name={name} value={selId} required={required} />}
      <input
        type="text"
        name={modo === "nome" ? name : undefined}
        value={termo}
        required={required && (modo === "nome" || !selId)}
        placeholder={placeholder}
        autoComplete="off"
        className={inputCls}
        onFocus={() => setAberto(true)}
        onChange={(ev) => {
          setTermo(ev.target.value);
          setSelId("");
          setAberto(true);
        }}
      />
      {aberto && termo.trim().length >= 2 && (itens.length > 0 || carregando) && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-hairline bg-card py-1 shadow-lg"
        >
          {carregando && itens.length === 0 && <li className="px-3 py-2 text-[12px] text-muted">Buscando…</li>}
          {itens.map((pr) => {
            const rotulo = `${pr.nome}${pr.concentracao ? ` ${pr.concentracao}` : ""}`;
            return (
              <li key={pr.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] hover:bg-surface-soft"
                  onClick={() => {
                    setSelId(pr.id);
                    setTermo(rotulo);
                    setAberto(false);
                    onSelecionarNome?.(rotulo);
                  }}
                >
                  <span className="font-medium text-ink">{rotulo}</span>
                  <span className="text-[11px] text-muted">
                    {pr.unidade}
                    {pr.controlado ? " · Controlado" : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
