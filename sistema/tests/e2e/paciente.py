"""E2E de tela (Playwright/Edge): cadastro de paciente, medidas, atendimento, receita e vacina. Uso: ver tests/e2e/README.md."""
import os, sys, time
from playwright.sync_api import sync_playwright
BASE = os.environ.get("E2E_BASE", BASE)
pw = open(os.environ["E2E_SENHA_ARQUIVO"], encoding="utf8").read().strip()
suf = str(int(time.time()))[-6:]
nome = f"Jornada Teste {suf}"
import random
def cpf_valido():
    n = [random.randint(0, 9) for _ in range(9)]
    for k in (9, 10):
        d = sum(v * (k + 1 - i) for i, v in enumerate(n)) % 11
        n.append(0 if d < 2 else 11 - d)
    return "".join(map(str, n))
def msgs(pg): return [t for t in pg.locator("[role=alert], [role=status]").all_inner_texts() if t.strip()]
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=True)
    pg = b.new_page(viewport={"width": 1280, "height": 1000})
    errs = []; pg.on("console", lambda m: errs.append(m.text[:150]) if m.type == "error" else None)
    pg.goto(BASE + "/login"); pg.fill("input[name=login]", os.environ.get("E2E_USUARIO", "jornada")); pg.fill("input[name=senha]", pw); pg.press("input[name=senha]", "Enter")
    pg.wait_for_timeout(3000); print("apos login:", pg.url, msgs(pg))
    if "escolher" in pg.url: pg.locator("button").first.click(); pg.wait_for_url(lambda u: "/login" not in u)
    # 1. cadastro de cidadão
    pg.goto(BASE + "/pacientes"); pg.wait_for_load_state("load")
    print("em:", pg.url, pg.locator("h1").all_inner_texts(), pg.locator("h2").all_inner_texts()[:4])
    print("form cadastro:", pg.locator("form").count(), "forms")
    pg.fill("input[name=nome]", nome); pg.fill("input[name=nomeMae]", "Mae Teste"); pg.fill("input[name=nascimento]", "1990-05-10"); pg.select_option("select[name=sexo]", "F"); pg.fill("input[name=cpf]", cpf_valido())
    pg.locator("form:has(input[name=nome]) button").last.click(); pg.wait_for_timeout(2500)
    print("cadastro ->", msgs(pg), "url", pg.url)
    pg.wait_for_url("**/pacientes/**"); print("paciente aberto:", pg.locator("h1").first.inner_text())
    def enviar(rotulo_form, botao, preencher, esperado):
        f = pg.locator(f"form[aria-label='{rotulo_form}']")
        preencher(f)
        f.get_by_role("button", name=botao).click()
        pg.wait_for_timeout(2500)
        print("MSG ", rotulo_form, "->", [t for t in f.locator("[role=alert], [role=status]").all_inner_texts() if t.strip()])
    # triagem
    def tri(f):
        f.locator("input[name=pesoKg]").fill("70,5"); f.locator("input[name=alturaCm]").fill("170"); f.locator("input[name=paSistolica]").fill("120"); f.locator("input[name=paDiastolica]").fill("80"); f.locator("input[name=saturacaoO2]").fill("98")
    pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
    print("forms:", [a for a in pg.locator("form[aria-label]").evaluate_all("els => els.map(e => e.getAttribute('aria-label'))")])
    enviar("Sinais vitais e antropometria", "Registrar medidas", tri, "")
    # atendimento
    def at(f):
        f.locator("textarea[name=subjetivo]").fill("Cefaleia ha 2 dias"); f.locator("textarea[name=objetivo]").fill("PA 120/80"); f.locator("textarea[name=avaliacao]").fill("Cefaleia tensional"); f.locator("textarea[name=plano]").fill("Analgesico e retorno se piorar"); f.locator("input[name=cid10]").fill("R51")
    enviar("Novo atendimento", "Finalizar atendimento", at, "")
    # receita
    def rc(f):
        f.locator("input[name=medicamento]").first.fill("Dipirona"); f.locator("input[name=concentracao]").first.fill("500 mg"); f.locator("input[name=posologia]").first.fill("1 cp a cada 6 h"); f.locator("input[name=quantidade]").first.fill("20")
    enviar("Nova receita", "Emitir receita", rc, "")
    # vacina
    def vc(f):
        f.locator("input[name=imunobiologico]").fill("55"); f.locator("input[name=dose]").fill("1"); f.locator("input[name=lote]").fill("L123"); f.locator("input[name=aplicadaEm]").fill("2026-12-11")
    enviar("Registrar vacina", "Registrar dose", vc, "")
    pg.wait_for_timeout(1500); pg.reload(); pg.wait_for_load_state("load")
    print("titulos:", pg.locator("h2").all_inner_texts())
    pg.screenshot(path=sys.argv[1] + "/jornada-paciente.png", full_page=True); print("altura pagina:", pg.evaluate("document.documentElement.scrollHeight"))
    print("erros console:", errs[:3])
    b.close()
