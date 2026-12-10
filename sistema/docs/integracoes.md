# Integrações com o Ministério da Saúde

Requisito inegociável: receber e enviar dados do governo federal. Esta página separa o que está
**implementado e testado** do que **depende de credencial ou de especificação oficial ainda não conferida**.
Nada aqui é "integrado ao vivo" até constar como `validado-ao-vivo`.

| Sistema | Natureza | Direção | Pré-requisito externo | Estado |
|---|---|---|---|---|
| RNDS (FHIR R4: imunização, resultados) | API HTTPS, mTLS | envio/recebimento | Certificado ICP-Brasil (A1) do estabelecimento, conta gov.br, credenciamento e homologação no portal RNDS | Bundle de imunização gerado e validado por schema próprio; **perfis BR-Core/guia oficial não conferidos**; transporte exige credenciais |
| CADSUS/CNS (PDQ/PIX) | Webservice | recebimento | Credencial CADSUS do município | Não implementado |
| Hórus/BNAFAR (BNDAF) | Webservice | envio | Credencial do município | Não implementado |
| e-SUS APS (LEDI 8.7.5 → PEC) | Arquivos Thrift (.esus, TBinaryProtocol) ou XML, enviados por API ao PEC do município | envio | Credencial de integração criada no PEC (módulo Integração) + **IDL/XSD oficial** (não publicado nas páginas da doc) | Parcial: modelo, validação das regras da ficha de Vacinação e requisições da API prontos e testados; **serialização travada** até obter o IDL |
| BPA-C/BPA-I (SIA) | Arquivo texto de layout fixo | envio | Nenhum externo: layout público DATASUS (página de transferência carrega por script; obter via SIA/BPA-Mag) | Não implementado (`bpa/bpai.ts` travado até conferir o layout) |
| SIGTAP | Zip com largura fixa + layout | recebimento | Download público DATASUS | Leitor dirigido por layout implementado e testado com amostra sintética |
| CNES | XML | recebimento | Exportação CNESNet | Leitor com **nomes de tag provisórios**, a conferir com arquivo real |
| SISAIH01 / APAC / RAAS / SINAN / SI-PNI | Arquivos | envio | Layouts oficiais | Não implementado |

## Como o sistema prova conformidade
1. **Contrato por esquema:** cada adaptador valida entrada (zod) e saída contra o formato oficial; testes em `tests/`.
2. **Modos:** `INTEGRACOES_MODO=mock|homologacao|producao` (padrão `mock`). Sem credenciais, `homologacao` falha com erro explícito, nunca finge sucesso.
3. **Prova ao vivo:** só após credenciamento. Registrar protocolo de retorno do MS como evidência.

## RNDS: fatos conferidos em rnds-guia.saude.gov.br (2026-12-10)
- Homologação: Auth `ehr-auth-hmg.saude.gov.br`; EHR `ehr-services.hmg.saude.gov.br` (a página "conector" cita outro host; confirmar com DATASUS).
- Produção: Auth `ehr-auth.saude.gov.br`; EHR por UF (ex. `sp-ehr-services.saude.gov.br`), definida pelo CNES.
- Token: GET ao Auth, depende do certificado digital vinculado ao estabelecimento; resposta JSON com `access_token` (validade ~30 min; reutilizar).
- Envio: `POST https://{host}/api/fhir/r4/Bundle` com `X-Authorization-Server: Bearer <token>` e `Authorization: <CNS do profissional>`; sucesso HTTP 200 com `Location` = id RNDS.
- **Não conferido:** caminho exato do token, perfil de Imunização (RIA).

## e-SUS LEDI: fatos conferidos (integracao.esusaps.bridge.ufsc.tech/ledi, 2026-12-10)
- LEDI APS 8.7.5, compatível com PEC e-SUS APS 5.6.2+. Formatos: Thrift (arquivo `.esus`, `dadoTransport` serializado com TBinaryProtocol, nome = uuid + `.esus`) ou XML.
- API do PEC: `POST {url}/api/recebimento/login` (campos `usuario`, `senha`; retorna cookie `JSESSIONID`) e `POST {url}/api/v1/recebimento/ficha` (campo `ficha` com o arquivo). Credenciais geradas pelo administrador do PEC; HTTPS obrigatório.
- Transporte: `uuidDadoSerializado`, `tipoDadoSerializado` (Vacinação=14, Atendimento Individual=4, Cadastro Individual=2, Procedimentos=7 …), `cnesDadoSerializado`, `codIbge`, `ineDadoSerializado`, `numLote`, `remetente`, `originadora`, `versao`.
- **Não obtido:** `.thrift`/`.xsd` oficiais, tabelas de códigos (imunobiológico, dose, estratégia, fabricante, CBO), regras de combinação de vacinas. O repositório `laboratoriobridge/esusaps-integracao` tem exemplos Java/Delphi; baixar o jar/IDL exige sua autorização.

## BPA: tentativa de obter o layout (2026-12-10)
- Manuais operacionais públicos da SES-DF (BPA 2023 e SIA 2025) foram baixados e lidos: descrevem o uso do BPA Magnético (importar/exportar remessas), **não** as posições do arquivo. Layout TOTVS: HTTP 403.
- Fonte provável do layout: documentação técnica do BPA no DATASUS (`datasus.saude.gov.br/transferencia-de-arquivos`, carregada por script) ou o próprio BPA Magnético instalado (gera/importa arquivos de teste). Sem isso, `bpa/bpai.ts` permanece travado.

## Pendências que bloqueiam a validação do sistema
- Credenciamento RNDS em homologação (certificado ICP-Brasil A1 do Fundo Municipal de Saúde / estabelecimento).
- Obter as especificações oficiais vigentes: Guia de Integração RNDS e perfis BR-Core, LEDI APS (integracao.esusab.ufsc.br/ledi), layout BPA/SIA e SISAIH01 (DATASUS), CNES XML.
- Credenciais reais bloqueiam só RNDS, CADSUS e Hórus. As integrações por arquivo (e-SUS, BPA, SISAIH01, SIGTAP, CNES) dependem apenas de obter as especificações públicas; nesta sessão SIGTAP recusou conexão e a página DATASUS não listou layouts. Nenhum layout foi escrito de memória.
- Decisão a confirmar: certificado do **Fundo Municipal de Saúde** (CNPJ 07.729.810/0001-22, citado no TR hospitalar) × e-CNPJ da Prefeitura já existente para outro sistema.
