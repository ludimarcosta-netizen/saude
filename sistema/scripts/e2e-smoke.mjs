import { execFileSync, spawn } from "node:child_process";
import { randomBytes, scrypt } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const ROOT = process.cwd();
const PORT = Number(process.env.E2E_PORT || 3410);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const PY_EXE = process.env.PYTHON_PLAYWRIGHT || "C:\\Users\\Ludimar\\AppData\\Local\\Programs\\Python\\Python312\\python.exe";

function obterTestDbUrl() {
  const envPath = path.resolve(ROOT, ".env");
  if (!process.env.DATABASE_URL && existsSync(envPath)) process.loadEnvFile(envPath);
  const raw = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!raw) throw new Error("Defina DATABASE_URL ou TEST_DATABASE_URL no ambiente.");
  const u = new URL(raw);
  u.pathname = "/saude_test";
  return u.toString();
}

const scryptHash = (senha) =>
  new Promise((resolve, reject) => {
    const salt = randomBytes(16);
    scrypt(senha, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(`scrypt$${salt.toString("hex")}$${key.toString("hex")}`);
    });
  });

async function esperarHealth(timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${BASE_URL}/api/health`);
      if (r.status === 200) {
        const j = await r.json();
        if (j.status === "ok" && j.db === "ok") return j;
      }
    } catch {
      // servidor ainda subindo
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("Timeout aguardando /api/health retornar 200");
}

function matarArvore(pid) {
  if (!pid) return;
  try {
    if (process.platform === "win32") {
      execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      process.kill(pid, "SIGTERM");
    }
  } catch {
    // já encerrado
  }
}

const PY_SCRIPT = `
import json, os, sys
from playwright.sync_api import sync_playwright

base = os.environ["E2E_BASE_URL"]
login = os.environ["E2E_USER"]
senha = os.environ["E2E_PASS"]
resultados = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    erros_pagina = []
    erros_500 = []
    page.on("pageerror", lambda err: erros_pagina.append(str(err)))
    page.on("response", lambda res: erros_500.append(f"{res.status} {res.url}") if res.status >= 500 else None)

    # 1. Healthcheck
    r_health = page.request.get(f"{base}/api/health")
    assert r_health.status == 200, f"/api/health status={r_health.status}"
    assert r_health.json().get("db") == "ok", "health db != ok"
    resultados.append("1. /api/health OK (200, db=ok)")

    # 2. Proteção sem sessão
    r_api = page.request.get(f"{base}/api/pacientes?q=aa")
    assert r_api.status == 401, f"/api/pacientes sem sessao status={r_api.status}"
    page.goto(f"{base}/pacientes", wait_until="networkidle")
    assert "/login" in page.url, f"Esperado redirect para /login, obteve {page.url}"
    resultados.append("2. Barreira sem sessão OK (/api/pacientes=401, /pacientes->/login)")

    # 3. Login + Shell moderno sem Tahoma
    page.fill('input[name="login"]', login)
    page.fill('input[name="senha"]', senha)
    page.click('form[aria-label="Login"] button')
    page.wait_for_url(lambda u: "/login/escolher" in u or u.rstrip("/") == base.rstrip("/"), timeout=15000)
    if "/login/escolher" in page.url:
        page.locator('form button[name="acesso"]').first.click()
        page.wait_for_url(lambda u: "/login" not in u, timeout=15000)
    page.wait_for_load_state("networkidle")
    assert page.url.rstrip("/") == base.rstrip("/"), f"Esperado '/', obteve {page.url}"
    font_family = page.evaluate("getComputedStyle(document.body).fontFamily")
    assert "tahoma" not in font_family.lower(), f"Fonte legada Tahoma ainda presente: {font_family}"
    resultados.append(f"3. Login e Home OK (fontFamily={font_family})")

    # 4. /configuracoes
    res_cfg = page.goto(f"{base}/configuracoes", wait_until="networkidle")
    assert res_cfg.status == 200, f"/configuracoes status={res_cfg.status}"
    page.locator('form[aria-label="Configurações do município"] button').click()
    page.locator('[role="status"]').wait_for(timeout=10000)
    resultados.append("4. /configuracoes salvando OK")

    # 5. /pacientes: preservação de formulário React 19 em erro
    page.goto(f"{base}/pacientes", wait_until="networkidle")
    sumario = page.locator("details summary", has_text="Cadastrar novo paciente")
    if sumario.count() > 0:
        sumario.first.click()
    nome_teste = "Cidadao Preserva Form React 19"
    form_pac = page.locator('form[aria-label="Novo paciente"]')
    form_pac.locator('input[name="nome"]').fill(nome_teste)
    form_pac.locator('input[name="nascimento"]').fill("1990-05-10")
    form_pac.locator('input[name="cpf"]').fill("11111111111")
    form_pac.locator('button').click()
    form_pac.locator('[role="alert"]').wait_for(timeout=10000)
    valor_nome = form_pac.locator('input[name="nome"]').input_value()
    assert valor_nome == nome_teste, f"Formulario apagou o nome no React 19! Valor atual: {valor_nome!r}"
    resultados.append("5. /pacientes preservou campos após erro de validação (fix React 19 OK)")

    # 6. Prontuário /pacientes/[id] em abas
    abrir = page.locator('a:has-text("Abrir")').first
    assert abrir.count() > 0, "Nenhum paciente para abrir em /pacientes"
    abrir.click()
    page.wait_for_url("**/pacientes/*", timeout=15000)
    page.wait_for_load_state("networkidle")
    assert "/pacientes/" in page.url, f"Esperado /pacientes/[id], obteve {page.url}"
    for tab_name in ["Atendimentos", "Sinais Vitais e Triagem", "Receitas e Atestados", "Vacinação", "Odontologia", "Pronto-Atendimento", "Visitas e Consumo"]:
        page.get_by_role("tab", name=tab_name).click()
    resultados.append("6. Prontuário /pacientes/[id] e todas as 7 abas clínicas OK")

    # 7. Rotas principais sem HTTP 500 ou erros JS
    for rota in ["/recepcao", "/triagem", "/agenda", "/laboratorio", "/estoque", "/internacao", "/faturamento", "/faturamento/aih"]:
        resp = page.goto(f"{base}{rota}", wait_until="networkidle")
        assert resp.status == 200, f"{rota} status={resp.status}"
    assert not erros_pagina, f"Erros JS em runtime: {erros_pagina}"
    assert not erros_500, f"Respostas HTTP 500: {erros_500}"
    resultados.append("7. Todas as 8 rotas operacionais retornaram HTTP 200 sem erros JS/500")

    browser.close()

print(json.dumps({"ok": True, "checks": resultados}, ensure_ascii=False, indent=2))
`;

async function main() {
  const dbUrl = obterTestDbUrl();
  const pool = new pg.Pool({ connectionString: dbUrl });
  const login = `e2e_${Date.now()}`;
  const senha = randomBytes(12).toString("hex");
  const sessionSecret = randomBytes(32).toString("hex");
  let usrId = null;
  let nextProc = null;

  try {
    const est = await pool.query("SELECT id FROM estabelecimento WHERE excluido_em IS NULL ORDER BY criado_em LIMIT 1");
    if (est.rowCount === 0) throw new Error("Nenhum estabelecimento ativo encontrado em saude_test");
    const estId = est.rows[0].id;
    const hash = await scryptHash(senha);
    const ins = await pool.query(
      "INSERT INTO usuario (login, nome, senha_hash, cbo) VALUES ($1, $2, $3, '225125') RETURNING id",
      [login, "E2E Smoke Runner", hash],
    );
    usrId = ins.rows[0].id;
    await pool.query(
      "INSERT INTO acesso (usuario_id, estabelecimento_id, perfil) VALUES ($1, $2, 'ADMIN')",
      [usrId, estId],
    );

    const nextBin = path.resolve(ROOT, "node_modules/next/dist/bin/next");
    nextProc = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(PORT)], {
      cwd: ROOT,
      env: {
        ...process.env,
        NODE_ENV: "production",
        DATABASE_URL: dbUrl,
        SESSION_SECRET: sessionSecret,
        INTEGRACOES_MODO: "mock",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    await esperarHealth();

    const out = execFileSync(PY_EXE, ["-c", PY_SCRIPT], {
      env: { ...process.env, E2E_BASE_URL: BASE_URL, E2E_USER: login, E2E_PASS: senha },
      encoding: "utf8",
    });
    console.log(out.trim());
  } finally {
    matarArvore(nextProc?.pid);
    if (usrId) {
      await pool.query("DELETE FROM audit_log WHERE usuario_id = $1", [usrId]).catch(() => {});
      await pool.query("DELETE FROM acesso WHERE usuario_id = $1", [usrId]).catch(() => {});
      await pool.query("DELETE FROM usuario WHERE id = $1", [usrId]).catch(() => {});
    }
    await pool.end();
  }
}

main().catch((e) => {
  console.error("E2E FALHOU:", e);
  process.exit(1);
});
