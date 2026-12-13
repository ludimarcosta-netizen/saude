"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Atualiza o painel a cada 5 s sem recarregar a página (recarregar perde a permissão de áudio do navegador) e, com a voz ligada,
 * fala só as chamadas novas (SIGSS: textToSpeech). As chamadas já exibidas ao abrir a página não são repetidas.
 */
export function PainelVivo({ chamadas }: { chamadas: { chave: string; fala: string }[] }) {
  const router = useRouter();
  const [voz, setVoz] = useState(false);
  const vistas = useRef<Set<string> | null>(null);
  useEffect(() => { const t = setInterval(() => router.refresh(), 5000); return () => clearInterval(t); }, [router]);
  useEffect(() => {
    if (vistas.current === null) { vistas.current = new Set(chamadas.map((c) => c.chave)); return; }
    const novas = chamadas.filter((c) => !vistas.current!.has(c.chave));
    novas.forEach((c) => vistas.current!.add(c.chave));
    if (!voz || !novas.length || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    for (const c of [...novas].reverse()) { const u = new SpeechSynthesisUtterance(c.fala); u.lang = "pt-BR"; u.rate = 0.9; window.speechSynthesis.speak(u); }
  }, [chamadas, voz]);
  function alternar() {
    const ligar = !voz;
    setVoz(ligar);
    if (ligar && "speechSynthesis" in window) { const u = new SpeechSynthesisUtterance("Voz ativada"); u.lang = "pt-BR"; window.speechSynthesis.speak(u); } // o clique libera o áudio
  }
  return <button type="button" onClick={alternar} aria-pressed={voz} className="fixed bottom-3 right-3 rounded-full border border-hairline bg-white px-3 py-1 text-[13px] text-muted opacity-60 hover:opacity-100">{voz ? "Voz ligada" : "Ligar voz"}</button>;
}
