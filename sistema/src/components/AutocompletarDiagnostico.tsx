"use client";
import { useEffect } from "react";

/**
 * Autocompletar de diagnóstico para todos os formulários (SIGSS: busca de CID e CIAP): qualquer campo de texto cujo nome comece com "cid" (cid10, cidPrincipal, cidSecundario...)
 * ou seja "ciap" ganha sugestões do catálogo (código e descrição) ao digitar 2 ou mais caracteres. Sem alterar os formulários: delegação de evento + <datalist> compartilhado.
 */
const CID = /^cid(?!adao)/i;
export function AutocompletarDiagnostico() {
  useEffect(() => {
    let lista = document.getElementById("sugestoes-diagnostico") as HTMLDataListElement | null;
    if (!lista) { lista = document.createElement("datalist"); lista.id = "sugestoes-diagnostico"; document.body.appendChild(lista); }
    let timer: ReturnType<typeof setTimeout> | undefined, controle: AbortController | undefined;
    const aoDigitar = (ev: Event) => {
      const el = ev.target as HTMLInputElement;
      if (!(el instanceof HTMLInputElement) || el.type !== "text" && el.type !== "") return;
      const nome = el.name ?? "";
      const rota = /^ciaps?$/.test(nome) ? "ciap" : CID.test(nome) ? "cid" : null;
      if (!rota) return;
      if (el.getAttribute("list") !== "sugestoes-diagnostico") el.setAttribute("list", "sugestoes-diagnostico");
      const q = el.value.trim();
      clearTimeout(timer);
      if (q.length < 2) { lista!.replaceChildren(); return; }
      timer = setTimeout(async () => {
        controle?.abort(); controle = new AbortController();
        try {
          const r = await fetch(`/api/${rota}?q=${encodeURIComponent(q)}`, { signal: controle.signal });
          if (!r.ok) return;
          const itens = (await r.json()) as { codigo: string; descricao: string }[];
          lista!.replaceChildren(...itens.map((i) => { const o = document.createElement("option"); o.value = i.codigo; o.label = `${i.codigo} · ${i.descricao}`; o.textContent = i.descricao; return o; }));
        } catch { /* consulta cancelada ou rede indisponível: o campo segue livre */ }
      }, 200);
    };
    document.addEventListener("input", aoDigitar);
    return () => { document.removeEventListener("input", aoDigitar); clearTimeout(timer); controle?.abort(); };
  }, []);
  return null;
}
