"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

/** Nota de uma voz pt-BR: neural ("Natural", "Online") e a do Google vencem as vozes antigas; pt-PT perde. */
export function notaDaVoz(v: { name: string; lang: string }): number {
  let n = 0;
  if (/^pt[-_]BR/i.test(v.lang)) n += 50; else if (/^pt/i.test(v.lang)) n += 10; else return -1;
  if (/natural/i.test(v.name)) n += 100;
  if (/online/i.test(v.name)) n += 80;
  if (/google/i.test(v.name)) n += 60;
  if (/francisca|thalita|antonio|antônio|brenda|giovanna|leila|fernanda|vitoria|vitória/i.test(v.name)) n += 20;
  if (/maria/i.test(v.name)) n += 10;
  if (/daniel/i.test(v.name)) n += 5;
  return n;
}

/**
 * Atualiza o painel a cada 5 s sem recarregar a página (recarregar perde a permissão de áudio do navegador) e, com a voz ligada,
 * fala só as chamadas novas (SIGSS: textToSpeech). As chamadas já exibidas ao abrir a página não são repetidas. A voz é a melhor pt-BR instalada
 * (ou a escolhida no seletor, que fica guardada no navegador); no Edge há vozes neurais ("Natural") bem melhores que as antigas do Windows.
 */
export function PainelVivo({ chamadas, servidorDeVoz = false }: { chamadas: { chave: string; fala: string }[]; servidorDeVoz?: boolean }) {
  const router = useRouter();
  const [voz, setVoz] = useState(false);
  const [vozes, setVozes] = useState<SpeechSynthesisVoice[]>([]);
  const [escolhida, setEscolhida] = useState("");
  const vistas = useRef<Set<string> | null>(null);
  const fila = useRef<Promise<void>>(Promise.resolve()); // chamadas tocam uma depois da outra
  useEffect(() => { const t = setInterval(() => router.refresh(), 3000); return () => clearInterval(t); }, [router]);
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const carregar = () => setVozes(window.speechSynthesis.getVoices().filter((v) => notaDaVoz(v) >= 0).sort((a, b) => notaDaVoz(b) - notaDaVoz(a)));
    const inicio = setTimeout(() => { carregar(); setEscolhida(window.localStorage.getItem("painel.voz") ?? ""); }, 0); // fora do corpo do efeito: o React não aceita setState síncrono aqui
    window.speechSynthesis.addEventListener("voiceschanged", carregar);
    return () => { clearTimeout(inicio); window.speechSynthesis.removeEventListener("voiceschanged", carregar); };
  }, []);
  /** Aviso "tim-dom" antes da fala (o SIGSS toca um som e fala 2,8 s depois): duas notas de sino, a segunda mais grave, cada uma com decaimento e um harmônico. */
  const aviso = useCallback(() => {
    try {
      const ctx = new AudioContext();
      [[784, 0], [587, 0.55]].forEach(([f, inicio]) => {
        [[1, 0.3], [2, 0.08]].forEach(([mult, vol]) => {
          const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + inicio;
          o.type = "sine"; o.frequency.value = f * mult;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
          o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 1.15);
        });
      });
      setTimeout(() => void ctx.close(), 2000);
    } catch { /* sem áudio: a fala segue */ }
  }, []);
  const falar = useCallback((texto: string) => {
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = "pt-BR"; u.rate = 0.92;
    const v = vozes.find((x) => x.name === escolhida) ?? vozes[0];
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  }, [vozes, escolhida]);
  /** Com servidor de voz: toca o áudio dele (/api/voz); se ele falhar ou o navegador recusar, fala com a voz do navegador. */
  const tocar = useCallback((texto: string) => {
    if (!servidorDeVoz) { falar(texto); return; }
    fila.current = fila.current.then(async () => {
      try {
        const a = new Audio(`/api/voz?t=${encodeURIComponent(texto)}`);
        await new Promise<void>((ok, erro) => { a.onended = () => ok(); a.onerror = () => erro(new Error("áudio")); a.play().catch(erro); });
      } catch { falar(texto); }
    });
  }, [servidorDeVoz, falar]);
  useEffect(() => {
    if (vistas.current === null) { vistas.current = new Set(chamadas.map((c) => c.chave)); return; }
    const novas = chamadas.filter((c) => !vistas.current!.has(c.chave));
    novas.forEach((c) => vistas.current!.add(c.chave));
    if (!voz || !novas.length || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (!servidorDeVoz) window.speechSynthesis.cancel();
    aviso();
    for (const c of [...novas].reverse()) setTimeout(() => tocar(c.fala), 1700);
  }, [chamadas, voz, tocar, aviso, servidorDeVoz]);
  function alternar() {
    const ligar = !voz;
    setVoz(ligar);
    if (ligar && ("speechSynthesis" in window || servidorDeVoz)) tocar("Voz ativada"); // o clique libera o áudio
  }
  function escolher(nome: string) {
    setEscolhida(nome);
    window.localStorage.setItem("painel.voz", nome);
    const u = new SpeechSynthesisUtterance("Senha ene, zero, zero, dois. Guichê um.");
    u.lang = "pt-BR"; u.rate = 0.92;
    const v = vozes.find((x) => x.name === nome); if (v) u.voice = v;
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
  }
  return (
    <div className="fixed bottom-3 right-3 flex items-center gap-2 opacity-60 hover:opacity-100">
      {!servidorDeVoz && vozes.length > 1 && <select aria-label="Voz do painel" value={escolhida || vozes[0]?.name} onChange={(e) => escolher(e.target.value)} className="max-w-56 rounded-full border border-hairline bg-white px-2 py-1 text-[12px] text-muted">{vozes.map((v) => <option key={v.name} value={v.name}>{v.name.replace(/ - Portuguese.*$/, "")}</option>)}</select>}
      <button type="button" onClick={alternar} aria-pressed={voz} className="rounded-full border border-hairline bg-white px-3 py-1 text-[13px] text-muted">{voz ? "Voz ligada" : "Ligar voz"}</button>
    </div>
  );
}
