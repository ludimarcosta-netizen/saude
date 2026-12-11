"""E2E de tela (Playwright/Edge): leito, internação, UTI com escore, transferência e alta. Uso: ver tests/e2e/README.md."""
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
    # leitos
    abrir("/internacao")
    cod = f"U{suf[-3:]}"
    enviar("Novo leito", "Cadastrar leito", lambda f: (f.locator("input[name=codigo]").fill(cod), f.locator("input[name=setor]").fill("UTI Adulto"), f.locator("select[name=tipo]").select_option("UTI")))
    abrir("/internacao")
    cod2 = f"E{suf[-3:]}"
    enviar("Novo leito", "Cadastrar leito", lambda f: (f.locator("input[name=codigo]").fill(cod2), f.locator("input[name=setor]").fill("Enfermaria"), f.locator("select[name=tipo]").select_option(index=0)))
    # internar
    abrir("/internacao")
    def intern(f):
        f.locator("input[name=busca]").fill(cpf)
        opts = f.locator("select[name=leitoId] option").all_inner_texts(); print("leitos disponiveis:", opts[:6])
        f.locator("select[name=leitoId]").select_option(label=[o for o in opts if cod in o][0])
        f.locator("input[name=cidPrincipal]").fill("J18.9")
    enviar("Internar paciente", "Internar", intern)
    # UTI
    abrir("/uti"); print("UTI mostra paciente:", nome in pg.locator("main").inner_text())
    print("UTI forms:", pg.locator("form[aria-label]").evaluate_all("els => els.map(e => e.getAttribute('aria-label'))"))
    pg.screenshot(path=S + "/uti.png", full_page=True)
    fs = pg.locator("form").filter(has=pg.locator("select[name=tipo]")).first
    if fs.count():
        fs.locator("select[name=tipo]").select_option("SOFA"); fs.locator("input[name=valor]").fill("6"); fs.locator("button").last.click(); pg.wait_for_timeout(2500)
        pg.reload(); print("UTI apos escore:", [l for l in pg.locator("main").inner_text().split("\n") if "SOFA" in l][:2])
    # transferir e alta
    abrir("/internacao")
    def transf(f):
        ops = f.locator("select[name=internacaoId] option").all_inner_texts(); f.locator("select[name=internacaoId]").select_option(label=[o for o in ops if nome in o][0])
        d = f.locator("select[name=leitoDestinoId] option").all_inner_texts(); f.locator("select[name=leitoDestinoId]").select_option(label=[o for o in d if cod2 in o][0])
    enviar("Transferir de leito", "Transferir", transf)
    abrir("/internacao")
    def alta(f):
        ops = f.locator("select[name=internacaoId] option").all_inner_texts(); f.locator("select[name=internacaoId]").select_option(label=[o for o in ops if nome in o][0])
    enviar("Dar alta", "Dar alta", alta)
    print("erros console:", errs[:3])
    b.close()
