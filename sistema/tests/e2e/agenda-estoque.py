"""E2E de tela (Playwright/Edge): agenda (gerar, agendar, cancelar) e estoque (produto, entrada, dispensação). Uso: ver tests/e2e/README.md."""
import os
import sys, time, random
from playwright.sync_api import sync_playwright
S = sys.argv[1] if len(sys.argv) > 1 else "."
pw = open(os.environ["E2E_SENHA_ARQUIVO"], encoding="utf8").read().strip()
BASE = os.environ.get("E2E_BASE", BASE)
suf = str(int(time.time()))[-6:]
nome = f"Hospital Teste {suf}"
def cpf_valido():
    n = [random.randint(0, 9) for _ in range(9)]
    for k in (9, 10):
        d = sum(v * (k + 1 - i) for i, v in enumerate(n)) % 11
        n.append(0 if d < 2 else 11 - d)
    return "".join(map(str, n))
cpf = cpf_valido()
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=True)
    pg = b.new_page(viewport={"width": 1280, "height": 1000})
    errs = []; pg.on("console", lambda m: errs.append(m.text[:150]) if m.type == "error" else None)
    pg.goto(BASE + "/login"); pg.fill("input[name=login]", os.environ.get("E2E_USUARIO", "jornada")); pg.fill("input[name=senha]", pw); pg.press("input[name=senha]", "Enter"); pg.wait_for_timeout(2500)
    def abrir(rota):
        pg.goto(BASE + rota); pg.wait_for_load_state("load"); pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
    def enviar(rotulo, botao, preencher):
        f = pg.locator(f"form[aria-label='{rotulo}']"); preencher(f); f.get_by_role("button", name=botao).click(); pg.wait_for_timeout(2500)
        m = [t for t in pg.locator(f"form[aria-label='{rotulo}'] [role=alert], form[aria-label='{rotulo}'] [role=status]").all_inner_texts() if t.strip()]
        print("MSG ", rotulo, "->", m)
    # paciente
    abrir("/pacientes")
    pg.fill("input[name=nome]", nome); pg.fill("input[name=nomeMae]", "Mae Teste"); pg.fill("input[name=nascimento]", "1975-03-20"); pg.select_option("select[name=sexo]", "M"); pg.fill("input[name=cpf]", cpf)
    pg.locator("form:has(input[name=nome]) button").last.click(); pg.wait_for_url("**/pacientes/**", timeout=15000); print("paciente:", nome)
    import datetime
    amanha = (datetime.date.today() + datetime.timedelta(days=1)).isoformat()
    # agenda
    abrir("/agenda?dia=" + amanha)
    enviar("Gerar horários", "Gerar", lambda f: None)
    abrir("/agenda?dia=" + amanha)
    print("horarios gerados:", pg.locator("li:has(button:has-text('Agendar'))").count())
    li = pg.locator("li:has(button:has-text('Agendar'))").first
    li.locator("input[name=busca]").fill(cpf); li.get_by_role("button", name="Agendar").click(); pg.wait_for_timeout(2500)
    pg.reload(); print("agendado aparece:", nome in pg.locator("main").inner_text())
    pg.get_by_role("button", name="Cancelar").first.click(); pg.wait_for_timeout(2000); pg.reload(); print("apos cancelar, paciente some:", nome not in pg.locator("main").inner_text())
    # estoque
    prod = f"Produto Teste {suf}"
    abrir("/estoque")
    enviar("Novo produto", "Cadastrar produto", lambda f: (f.locator("input[name=nome]").fill(prod), f.locator("input[name=unidade]").fill("cp")))
    abrir("/estoque")
    def entrada(f):
        ops = f.locator("select[name=produtoId] option").all_inner_texts(); f.locator("select[name=produtoId]").select_option(label=[o for o in ops if prod in o][0])
        f.locator("input[name=lote]").fill("LT" + suf); f.locator("input[name=validade]").fill("2028-12-31"); f.locator("input[name=quantidade]").fill("50")
    enviar("Entrada de estoque", "Registrar entrada", entrada)
    abrir("/estoque")
    def disp(f):
        ops = f.locator("select[name=produtoId] option").all_inner_texts(); f.locator("select[name=produtoId]").select_option(label=[o for o in ops if prod in o][0])
        f.locator("input[name=quantidade]").fill("10"); f.locator("input[name=busca]").fill(cpf)
    enviar("Dispensação", "Dispensar", disp)
    abrir("/estoque"); txt = pg.locator("main").inner_text(); print("saldo exibido:", [l for l in txt.splitlines() if prod in l][:2])
    enviar("Dispensação", "Dispensar", lambda f: (f.locator("select[name=produtoId]").select_option(label=[o for o in f.locator("select[name=produtoId] option").all_inner_texts() if prod in o][0]), f.locator("input[name=quantidade]").fill("999"), f.locator("input[name=busca]").fill(cpf)))
    print("erros console:", errs[:3])
    b.close()
