# Testes de tela (E2E)

Percorrem as telas reais com Playwright (Python) e o Edge, contra uma instância **de testes** (base `saude`, `INTEGRACOES_MODO=mock`). Nunca aponte para a base migrada: criam pacientes, leitos, produtos e agendamentos.

## Preparação
1. Suba o app (`docker compose up -d --build app` ou `pnpm dev`) com `DATABASE_URL` da base de testes.
2. Crie um usuário ADMIN de teste nessa base e guarde a senha em um arquivo local fora do repositório.
3. `pip install playwright` (usa o Edge instalado, `channel="msedge"`).

## Execução
```
E2E_BASE=http://localhost:3411 E2E_USUARIO=jornada E2E_SENHA_ARQUIVO=/caminho/senha.txt python tests/e2e/paciente.py <pasta-de-capturas>
E2E_... python tests/e2e/hospitalar.py <pasta-de-capturas>
E2E_... python tests/e2e/agenda-estoque.py <pasta-de-capturas>
```
`paciente.py`: cadastro, medidas, atendimento, receita e vacina. `hospitalar.py`: leito, internação, UTI, transferência e alta. `agenda-estoque.py`: agenda e estoque. `laboratorio-regulacao.py`: laboratório, regulação, território, vigilância e faturamento. `profissionais-odonto-receita.py`: CNS/CBO, odontograma e receita ligada ao estoque (args: pasta da senha, URL, código SIGTAP). Cada passo imprime `MSG <formulário> -> [mensagem]`; falha de validação aparece ali (foi assim que foram achados os bugs de campo vazio e vírgula decimal).
