import sys, time
from playwright.sync_api import sync_playwright
S = sys.argv[1]
pw = open(S + "/jornada-senha.txt", encoding="utf8").read().strip()
BASE = sys.argv[2] if len(sys.argv) > 2 else "http://localhost:3410"
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=True)
    pg = b.new_page(viewport={"width": 1280, "height": 1000})
    errs = []; pg.on("console", lambda m: errs.append(m.text[:150]) if m.type == "error" else None)
    pg.goto(BASE + "/login"); pg.fill("input[name=login]", "jornada"); pg.fill("input[name=senha]", pw); pg.press("input[name=senha]", "Enter"); pg.wait_for_timeout(2500)
    print("apos login:", pg.url)
    def abrir(rota):
        pg.goto(BASE + "/" + rota); pg.wait_for_load_state("load"); pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
    def msgs(rotulo): return [t for t in pg.locator(f"form[aria-label='{rotulo}'] [role=alert], form[aria-label='{rotulo}'] [role=status]").all_inner_texts() if t.strip()]
    # profissionais
    abrir("usuarios"); print("h1:", pg.locator("h1").first.inner_text(), "| menu tem Profissionais:", "Profissionais" in pg.locator("nav").inner_text())
    f = pg.locator("form[aria-label='CNS e CBO do profissional']").first
    f.locator("input[name=cbo]").fill("12AB"); f.get_by_role("button", name="Salvar").click(); pg.wait_for_timeout(1500); print("CBO invalido ->", msgs("CNS e CBO do profissional")[:1])
    f = pg.locator("form[aria-label='CNS e CBO do profissional']").first
    f.locator("input[name=cbo]").fill("225125"); f.get_by_role("button", name="Salvar").click(); pg.wait_for_timeout(1500); print("CBO valido ->", msgs("CNS e CBO do profissional")[:1])
    pg.screenshot(path=S + "/usuarios.png")
    # paciente: receita + plano odonto + dente
    abrir("pacientes")
    pg.locator("a[href^='/pacientes/']").first.click(); pg.wait_for_load_state("load"); pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
    pg.wait_for_timeout(1500); pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
    print("paciente:", pg.url)
    f = pg.locator("form[aria-label='Plano de tratamento odontológico']"); 
    import re
    cod = sys.argv[3] if len(sys.argv) > 3 else "0101010010"
    f.locator("input[name=procedimento]").first.fill(cod); f.locator("input[name=dente]").first.fill("16"); f.get_by_role("button", name="Criar plano").click(); pg.wait_for_timeout(2500)
    print("plano ->", msgs("Plano de tratamento odontológico"))
    pg.reload(); pg.wait_for_timeout(1500); pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
    f = pg.locator("form[aria-label='Odontograma']")
    print("form odontograma presente:", f.count())
    f.locator("input[name=dente]").fill("26"); f.locator("input[name=extraido]").check(); f.get_by_role("button", name="Salvar dente").click(); pg.wait_for_timeout(2000)
    print("dente ->", msgs("Odontograma"))
    pg.reload(); print("lista mostra extraidos 26:", "extraídos: 26" in pg.locator("main").inner_text())
    f = pg.locator("form[aria-label='Odontograma']"); pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
    f.locator("input[name=dente]").fill("19"); f.locator("input[name=ausente]").check(); f.get_by_role("button", name="Salvar dente").click(); pg.wait_for_timeout(1500); print("FDI invalido ->", msgs("Odontograma"))
    # receita
    pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
    print("datalist opcoes:", pg.locator("datalist#produtos-estoque option").count())
    f = pg.locator("form[aria-label='Nova receita']")
    f.locator("input[name=medicamento]").first.fill("Dipirona Teste UI"); f.locator("input[name=posologia]").first.fill("1 cp 6/6h"); f.locator("input[name=quantidade]").first.fill("10"); f.get_by_role("button", name="Emitir receita").click(); pg.wait_for_timeout(2000)
    print("receita ->", msgs("Nova receita"))
    pg.screenshot(path=S + "/paciente-novas.png", full_page=False)
    print("erros console:", errs[:3])
    b.close()
