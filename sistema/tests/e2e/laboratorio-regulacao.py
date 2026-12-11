"""E2E de tela (Playwright/Edge): laboratório, regulação, território, vigilância e faturamento. Uso: ver tests/e2e/README.md."""
import os
import sys, time, random
from playwright.sync_api import sync_playwright
S = sys.argv[1] if len(sys.argv) > 1 else "."
pw = open(os.environ["E2E_SENHA_ARQUIVO"], encoding="utf8").read().strip()
BASE = os.environ.get("E2E_BASE", "http://localhost:3411")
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
    hoje = datetime.date.today().isoformat(); amanha = (datetime.date.today() + datetime.timedelta(days=1)).isoformat()
    # laboratório
    abrir("/laboratorio")
    enviar("Pedir exame", "Solicitar exame", lambda f: (f.locator("input[name=busca]").fill(cpf), f.locator("input[name=procedimento]").fill("0202010120")))
    abrir("/laboratorio"); print("exame listado:", nome in pg.locator("main").inner_text())
    # regulação
    abrir("/regulacao")
    def enc(f):
        f.locator("input[name=busca]").fill(cpf); f.locator("input[name=especialidade]").fill(f"Cardiologia{suf}"); f.locator("select[name=risco]").select_option(index=1); f.locator("input[name=cid10]").fill("I10"); f.locator("textarea[name=justificativa]").fill("Hipertensao de dificil controle")
    enviar("Novo encaminhamento", "Encaminhar", enc)
    abrir("/regulacao"); print("encaminhamento na fila:", f"Cardiologia{suf}" in pg.locator("main").inner_text())
    li = pg.locator("li, tr, div").filter(has_text=f"Cardiologia{suf}").filter(has=pg.locator("input[name=destino]")).last
    li.locator("input[name=destino]").first.fill("Hospital Regional"); li.locator("input[name=dataAgendada]").first.fill(amanha); li.get_by_role("button", name="Agendar").first.click(); pg.wait_for_timeout(2500)
    pg.reload(); print("apos agendar, em acompanhamento:", "Hospital Regional" in pg.locator("main").inner_text())
    # território
    abrir("/territorio")
    enviar("Nova família", "Cadastrar família", lambda f: (f.locator("input[name=responsavel]").fill(cpf), f.locator("input[name=logradouro]").fill("Rua das Flores"), f.locator("input[name=numeroEnd]").fill("10"), f.locator("input[name=bairro]").fill("Centro"), f.locator("input[name=microarea]").fill("02")))
    abrir("/territorio"); print("familia listada:", "Rua das Flores" in pg.locator("main").inner_text())
    # vigilância
    abrir("/vigilancia")
    enviar("Notificar agravo", "Notificar", lambda f: (f.locator("input[name=busca]").fill(cpf), f.locator("input[name=cid10]").fill("A90"), f.locator("input[name=dataSintomas]").fill(hoje)))
    abrir("/vigilancia"); print("notificacao listada:", nome in pg.locator("main").inner_text())
    # faturamento
    abrir("/faturamento"); print("faturamento:", pg.locator("h1").first.inner_text(), "| links:", pg.locator("a[href*=bpa], a[download], a[href*=faturamento]").all_inner_texts()[:4])
    pg.screenshot(path=S + "/faturamento.png", full_page=False)
    print("erros console:", errs[:3])
    b.close()
