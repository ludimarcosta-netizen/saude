import Link from "next/link";
import { btnSm } from "./primitives";

export function Paginacao({
  pagina,
  porPagina,
  total,
  basePath,
  searchParams = {},
}: {
  pagina: number;
  porPagina: number;
  total: number;
  basePath: string;
  searchParams?: Record<string, string | undefined>;
}) {
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  const inicio = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const fim = Math.min(total, pagina * porPagina);

  const linkPara = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) {
      if (v && k !== "pagina") qs.set(k, v);
    }
    if (p > 1) qs.set("pagina", String(p));
    const s = qs.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  if (total === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-3 text-[13px] text-muted">
      <span className="tabular-nums">
        Mostrando <b className="font-medium text-ink">{inicio}</b>–<b className="font-medium text-ink">{fim}</b> de{" "}
        <b className="font-medium text-ink">{total.toLocaleString("pt-BR")}</b>
      </span>
      {totalPaginas > 1 && (
        <div className="flex items-center gap-2">
          {pagina > 1 ? (
            <Link href={linkPara(pagina - 1)} className={btnSm}>
              ← Anterior
            </Link>
          ) : (
            <span className={`${btnSm} pointer-events-none opacity-40`}>← Anterior</span>
          )}
          <span className="px-1 text-[12px] tabular-nums">
            Página {pagina} de {totalPaginas}
          </span>
          {pagina < totalPaginas ? (
            <Link href={linkPara(pagina + 1)} className={btnSm}>
              Próxima →
            </Link>
          ) : (
            <span className={`${btnSm} pointer-events-none opacity-40`}>Próxima →</span>
          )}
        </div>
      )}
    </div>
  );
}
