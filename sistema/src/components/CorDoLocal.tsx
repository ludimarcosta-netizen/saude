/** Marca de cor do local de chamada ao lado do nome do local (SIGSS: cor_ultimo_chamado). */
export function CorDoLocal({ cor }: { cor: string }) {
  return <span aria-hidden className="mr-3 inline-block h-[0.8em] w-[0.8em] rounded-sm align-baseline" style={{ background: cor }} />;
}
