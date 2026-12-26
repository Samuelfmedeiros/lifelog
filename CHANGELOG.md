# 📋 CHANGELOG — LifeLog

## [2026-12-09] - migração da rota de capas: Worker próprio (morto) → Cloudflare Workers AI

- `refactor(covers)`: rota ÚNICA de geração agora é `scripts/regen-covers-ai.py` → Cloudflare Workers AI (`@cf/black-forest-labs/flux-1-schnell`, cota gratuita diária). Credenciais em `~/.hermes/.env` (`CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_FULL_TOKEN`), nunca no repo.
- Cadeia antiga ABOLIDA: Worker próprio `lifelog-capa...workers.dev` (NXDOMAIN no DNS), NVIDIA NIM (404, catálogo sem modelo de imagem), ComfyUI local (era `F:/` do Windows) e fallback remoto Douglas. Pollinations reprovada: renderiza escuro e o gate exige claro.
- Watchdog `~/.hermes/scripts/verify-covers-ai.py` (cron 27419f2d064d) reescrito: não gera mais imagem em casa, delega pro script canônico do repo (prompt/gate/crop em um lugar só). Mantém re-encode de JPEG→WebP, pós-órfão, checagem de drift CDN×repo e VLM opcional (`LIFELOG_COVER_VLM=1`).
- `test(covers)`: `scripts/test_regen_covers_cf.py` — 3/3 contratos verdes (fetch falho não grava nem vaza `.try*`; multi-variante escura→clara grava 2100×900; limpeza sem resíduos).
- Prova real: `dogwalk-o-backup-que-mentia` regenerada (58180 bytes, 86.6% brilho, 0.2% branco, bordas 715/715) e aprovada em auditoria visual individual.
- Limpeza: 9 arquivos `.try*.tmp` versionados removidos do índice; `scripts/generate-cover.py` marcado como LEGADO (aponta pro canônico); `.env` local sem a chave do worker morto; `LIFELOG_MAP.md` atualizado.
- Limpeza de resíduos (mesmo dia): `~/.hermes/scripts/lifelog-auto-pipeline.sh` (órfão, 0 crons) sai da rota morta — passo de covers lista slugs sem capa respeitando o `cover:` do frontmatter, chama o canônico e mantém fallback PIL com verificação de existência no fim (fail-closed); `portfolio-covers-autogen.py` (Portifólio, rota Worker morta) marcado DEPRECADO — migração do Portifólio é tarefa futura; `AGENTS.md` com bloco de sessão 2026-12-09 e ponteiro corrigido. Backups `*.bak-20261209`.

## [2026-11-27] (continuação) - gate de pixels no pipeline + falha rápida sem chave

- `feat(covers)`: `scripts/cover_gate.py` mede dimensão/brightness/branco/bordas; `regen-covers-ai.py` tenta até `LIFELOG_COVER_TRIES` (3) variantes e só salva a que passa — antes, 3 de 10 capas reprovadas entrariam no ar.
- `fix(covers)`: `generate-cover.py` não inventa mais `dev-capa-key`; sem chave, falha com `SEM LIFELOG_COVER_API_KEY`.
- `test(covers)`: 6 testes sintéticos do gate (boa, branca, escura, borda, fora de 21:9, score) — total 13 testes verdes com `test_cover_brief.py`.

## [2026-11-27] - prompts de capa contextuais (motivo + tese); 10 capas de exemplo aprovadas

- `feat(covers)`: novo `scripts/cover_brief.py` — fonte única com `TAG_MOTIF` (8 motivos semânticos), `read_brief` (title/description/tags), tese do post e paleta do projeto como âncora; fim da cena fixa por projeto e do `PROJECT_STYLES` duplicado.
- `refactor(covers)`: `regen-covers-ai.py`, `generate-cover.py` e `gerar-capas-21x9.py` importam o módulo; variação determinística por `sha1(slug)` dentro do motivo; paleta do yurumi corrigida (`#0b1424` → `#fde68a`).
- `test(covers)`: `scripts/test_cover_brief.py` — 7 testes (prompts distintos, três camadas, tag de projeto não decide motivo, mesma cena com variação, determinismo, paleta clara).
- Prova: 10 capas 2100x900 em `/tmp/opencode/capas-exemplo-20261127/` + montage aprovada; gate de pixels 7/10. Só posts novos; nenhuma capa do acervo tocada.

## [2026-11-11] - 12 commits em 4 branches (LGPD, release de post PT+EN, capas); doc em fdfd/2026-11-11; push da lateral ok

- `7cc77fb` banner de consentimento ligado ao layout + chaves i18n mergeadas (`feat/lgpd-consent`).
- `9d11175` release do post arachne PT+EN com ocultos-data; `9a4438e`/`005808a` reencode de JPEG e recorte 21:9 nas capas.
- `main` local 2 à frente / 5 atrás de `origin/main` → doc na lateral `fdfd/2026-11-11`, push da lateral ok; sync de código pendente.

## [2026-11-10] - 16 commits em 5 branches: 2 releases de post PT+EN, refações do pipeline e capas; push origin ok

- **conteúdo**: `0d9f751` post capivara (três alarmes que reportavam verde) e `85bd54d` post tatuengine (veredito sem prova), ambos PT+EN com `ocultos-data`.
- **pipeline/capas**: `02d8455` motivo por tag em 100% dos posts, `413b87d`/`95bec97` post + sync ocultos do Capivara, `76477e9` post do yurumi, `8320b81`/`fbc27c9` residuals de campanha.
- **refações**: 6 commits `refazer:` (recusas do pipeline de posts do Yurumi, 16:06 e 19:06-19:08).
- `main` local estava 10 atrás de `origin/main`; doc em worktree sobre `origin/main`, push FF e `main` avançada.

## [2026-11-09] - 1 commit em main (ordem de importação do build); push origin ok

- `5e804e51` fix(build), 12:24.
- 7 sujos preservados (cover-cache, cover-jobs-old, ortografia + 4 backups).

## [2026-11-06] - 12 commits em 5 branches: release tatuengine + capas AI + pipeline; push origin ok

- **conteúdo**: `74787b2` release(post) tatuengine-os-instrumentos-que-mentiam PT+EN em `origin/main`; `daeeb20` post oculto equivalente no main local.
- **feat/fix**: `508c05d` pipeline + posts ocultos, `b7bdc77` (PR #86) sprite/covers pipeline improvements, `3577404`/`22693fb`/`fcfe6f2` capas AI WebP, `5397cd0` fix de build de capa, `1726938` capa do forgetgate (watchdog).
- **campanhas**: `roger/lifelog-20261106-124030`, `-153527`, `roger/lifelog-entrega-20261106-154740` (`4da02b6`) e `roger/lifelog-20261105-212235` (`581edf1`).
- main local 1 atrás de origin antes da rodada; doc em worktree, push FF.

## [2026-11-05] - 13 commits em 4 branches: 3 posts liberados PT+EN, gate E2E e navbar; push origin ok

- **conteúdo**: `5932c3d`/`a841296`/`2baff8e` release de posts (tatuengine, portfolio, arachne) PT+EN + ocultos-data no `origin/main`.
- **feat/test**: `06164db` gate e2e destravado com fixture derivada do acervo; `cb21399` teste de dedupe com sessionStorage injetado; `9013d52` fix(ui) navbar.
- **campanhas**: `roger/lifelog-20261105-084436`, `-204810` e `-212235` (HEAD `847c066`).
- main local 1 à frente / 3 atrás do origin antes da rodada; doc em worktree, push FF e cherry-pick do `9013d52` para preservar o fix da navbar.

## [2026-11-04] - 23 commits em 5 branches: evento post_depth + 2 posts liberados (capivara/dogwalk); push origin ok

- **conteúdo**: `663f69f`/`4ee8a88` posts capivara e dogwalk ocultos → release PT+EN; `b02a5f8` remove post recusado; `dfad635` refaz post tatuengine sem detalhes internos; `7f8fb3a` sync ocultos-data.
- **feat**: `61e0e8b` evento post_depth (profundidade de leitura).
- **teste/infra**: `1178e84` capa versionada fora do git; `4de1aa0`/`a5c2dac` guard do config de e2e; `a1cc153`/`583fc69` vitest.config.ts deduplicado.
- Campanhas roger/* e fix/e2e-ratchet-vencido PENDING merge no main. main 0/0 com origin; docs pushados.

## [2026-11-03] - 17 commits em 5 branches: post Arachne oculto + release TatuEngine + scrub de revenue + e2e de ocultos; push origin ok

- **conteudo**: `39c86b8` post arachne PT+EN hidden; `ae51a56` release tatuengine-case-b2b-ternario-32gb; `8f41488` scrub de revenue real; `8f12b73` remove CTA de venda; `9051fdf` remove receita residual; `b3fdaf3` cria EN ausente.
- **infra/ci**: `1dbedd4` marcadores de conflito do merge `df361b4`; `3172c2f` contrato dos specs de ocultos + guarda do feed EN; `5549368` Fix tests (#269).
- **entregas Roger**: `5b062f1` / `554d87f` / `ca95389` / `d103d45` / `8671e0c` / `aa9d2c5` nas 3 campanhas de 03/11.
- Doc no `main` (8 a frente, FF-safe) com push origin verificado. Campanhas com merge/push PENDING (ordem do Samuel).

## [2026-11-01] - 11 commits na campanha roger/lifelog-20261101-140559 (2 posts liberados + gate de /ocultos); push origin ok

- **release**: `4540048` lifelog-o-linter-do-proprio-acervo e `065eca9` capivara-a-senha-que-o-ci-executava (PT+EN + ocultos-data); `3cfaccb` post oculto do linter.
- **fix**: `17e3e7c`/`11452c4` fecham acesso publico ao preview de /ocultos; `99e083f` corrige falso positivo de data-project=dev; `ba40889` mascara caminho do vault; `8f275e8` remove CTA de venda.
- Campanha pushada no origin; merge no main PENDING (ordem do Samuel). origin/main seguiu com 8 commits de outra sessao. Docs de fim de dia no main, push origin OK.

## [2026-10-31] - 15 commits: 3 posts ocultos liberados + 3 recusas refeitas + watchdog; push origin ok

- **feat/release**: 3 posts ocultos (descobertas-o-308, portfolio-os-titulos, dogwalk-screenshots) publicados PT+EN com `ocultos-data` + `nova-historia-arachne-2026-10-29` republicado.
- **refazer**: recusas de nova-historia-arachne (issues #179/#162) e tatuengine-case-b2b-ternario-32gb.
- **fix**: limpeza de conteudo (2 posts) + versionamento de post orfao pelo watchdog. Push `origin` OK.

## [2026-10-30] - 5 commits: 2 posts liberados + refazer de recusa + versionamento de capa/post orfao; push origin ok

- **release(post)** (`8755ff4`, `42f1a4e`): `yurumi-a-mensagem-que-saiu-sem-recibo` + `nova-historia-lifelog-2026-10-30` (PT+EN + ocultos-data).
- **refazer** (`00cb467`): recusa de `nova-historia-arachne-2026-10-29` refeita.
- **fix(watchdog)** (`ecc30f2`, `63b87b3`): capa + post orfao versionados (auto-heal do push).
- Push `origin` OK; diffs de estado de loop preservados.

## [2026-10-28] - 4 commits: 2 posts hidden + redirect vercel; push origin ok

- **feat(posts)** (`055e807`, `84f5a41`): nova-historia-dogwalk-2026-10-28 + capivara-medir-douglas-por-ssh (hidden).
- **fix(vercel)** (`fed3683`, `aa9a485`): redirect lifelog-sepia.vercel.app -> lifelog.seu.pet (host-aware).
- Fast-forward origin/main (2 commits); push origin OK. 12 diffs preservados.

## [2026-10-27] - 8 commits: 2 posts liberados + recusas + auto-heal de capa; push origin ok
- **feat(posts)** (`0240f52`, `364724e`): portfolio-amarracao-utm-medicao PT+EN hidden + ocultos-data tatuengine.
- **fix(watchdog)** (`0d17dae`, `c30f0ce`): post orfao + capa AI versionados (auto-heal).
- **release(post)** (`fc9f106`, `a6af2c8`): liberacao dos 2 posts (PT+EN + ocultos-data).
- **refazer** (`da6e38e`, `6330eed`): recusa de 2 posts.
- Push origin OK - HEAD main: `a6af2c8`.

## [2026-10-26] - 2 commits do watchdog (capa AI + post orfao), ambos ja no origin; push ok
- **fix(watchdog)** (`0d89fa0`): capa AI de `portfolio-a-porta-que-servia-o-app-errado`.
- **fix(watchdog)** (`273435e`): post orfao `portfolio-a-porta-que-servia-o-app-errado` versionado.
- **ops(sync)**: `origin/main` ja continha os 2 commits (fast-forward `0d89fa0..2866d9d`); commits de hoje = 2, push `origin` OK.

## [2026-10-25] - 18 commits: 3 posts (guard/flag, mensagem sem recibo, erro do vizinho 500) + amarracao da loja; push origin OK
- **posts**: `ed122d3`/`4f95447`/`197451f` (yurumi — a mensagem que saiu sem recibo: hidden -> recusa -> capa refeita, issue #88); `7f50333`/`329cfbb` (o guard que lia a flag como diretorio); `1c2755c`/`11d1765`/`8f0eec8` (descobertas — o erro do vizinho que virava meu 500: feat -> release -> links internos).
- **feat(amarracao)** (`dec6b1a`, `3f39e4e`, `d103b29`, `c1469dd`, `796f4a7`): saida para a loja no CORPO do post + UTM canonico; guard de link sem UTM no build; guard entende `--outDir`; loja fora da navbar abaixo de 400px.
- **test** (`902bba8`, `13fe920`, `a4af1e5`, `656701b`): baselines VRT na CI ubuntu + ratchet pago (#87); stub de analytics no preview; unit do bootstrap do playwright config; canary same-origin.
- 18 commits na main - push `origin` OK - HEAD main: `8f0eec8` + doc.

## [2026-10-24] - 1 commit: amarracao home/navbar -> loja com UTM; baselines VRT regeradas
- **feat(amarracao)** (`60eb803`): `StoreExitBlock` na home PT/EN + link Loja/Store na navbar + e2e `amarracao` (home, `/en/`, `/arquivo`, `/en/archive`).
- Medido antes: `lifelog.seu.pet` e `/arquivo` com 0 links para `skills.seu.pet`.
- 1 commit no dia na branch `roger/lifelog-20261024-164219` - push `origin` OK - HEAD `60eb803` + doc.

## [2026-10-23] - 3 commits: post oculto novo + suite assinar/liberar curada; push origin OK
- **feat(posts)** (`25d7f94`): post hidden PT+EN + capa IA.
- **test** (`66e184f`): corrige suite quebrada e2e+unit do fluxo assinar/liberar.
- **docs** (`18658fb`): post na faixa de 900 palavras.
- 3 commits no dia - push origin OK - HEAD main: `66e184f`.

## 2026-10-22 - 7 commits: 3 posts ocultos + 3 releases + fix de capa (flat art claro)
- **feat(posts)**: `e1db520` (arachne — o plugin que dizia enabled), `efeb449` (descobertas — o CI que aprovava tudo), `798099b` (lifelog — o header que a borda reescrevia) — PT+EN hidden + capa IA.
- **fix(covers)** (`2250027`): estilo lifelog vira flat art claro — 9a reincidencia da classe escura.
- **release(post)**: `094efe2` (arachne), `23581e1` (descobertas), `b2ad687` (seguranca — o falso critico que veio de casa) — PT+EN + ocultos-data, liberacao manual.
- 7 commits no dia · push origin OK (fast-forward via `HEAD:main`) · HEAD: `798099b`.

## 2026-10-05 - 19 commits no dia (release de 12 posts + refazer #67 + VRT/e2e) e main DIVERGIDA
- **release(posts)**: 12 commits `release(post)` liberando pares PT+EN com `ocultos-data` (Dogwalk x3, Capivara, Arachne, Portifolio x2, Yurumi x2, TatuEngine, seguranca, portfolio) + os `feat(lifelog)` dos ocultos.
- **refazer** (`5681ee2`, `ba60378`, `139d4e3`, `ed1d84e`): recusas dos posts rejeitados - #67 (a campanha que degradou em silencio) e dos duplicados de portfolio/seguranca.
- **test(vrt)/e2e** (`f247b39`, `3082f3b`, `08f2c6a`, `d9c2424`): workflows de regeneracao de baseline, ratchet de a11y zerado e guard de tema duplicado no mesmo dia.
- **fix(ci)** (`3ac1da1`): o workflow de VRT regenera os baselines e abre PR de verdade. **dependabot** (`282071c`): `peter-evans/create-pull-request` 6 -> 8.
- **BLOQUEIO - push RECUSADO**: `git push origin main` volta `non-fast-forward`. `main` local esta **2 commits a frente e 38 atras** do `origin/main` (tip remoto `3ac1da1`, de 05/10 19:53). Sem force-push e sem reset: resolver os 2 commits locais (`f727600`, `eb36b2a`) contra o remoto exige decisao do dono.
- `e2e/known-failures.json` segue staged (nao tocado). Working tree com 325 entradas, em sua maioria `.bak-*`/estados de loop.
- 19 commits em todas as branches - **push do dia recusado** - HEAD main local: `f727600`.

## [2026-09-15] - resgate da tree suja: a11y dos cards + pills yurumi + 3 posts orfaos
- **fix(a11y)** PostCard: chips de tag fora da âncora do card (HTML invalido derrubava nome acessivel).
- **fix(e2e)** lifelog.spec.ts ganha yurumi; ratchet 8->7 (entrada das pills paga).
- **feat(posts)**: `descobertas-as-tres-respostas-do-monitor`, `lifelog-o-ciclo-do-nao`, `portfolio-a-fabrica-de-candidaturas` (PT+EN hidden + capas restauradas do historico) — estavam no disco huercos desde 06-12/09.
- **Validacao**: build 1321 pag, guards 0 erros, vitest 89, E2E 420 passed no padrao do gate.
- **Merge PR #56** (OK do Samuel): quitacao da pendencia `fix/cards-a11y-pills-orfaos` registrada na entrada de fim de dia abaixo.

## [2026-09-15] - 2 posts liberados (350 links hreflang + CI por indulgencia)
- **post+release** (`8960445`->`b142105`): os 350 links que apontavam para o nada — recusa + reescrita didatica (hreflang) + PT+EN com ocultos-data.
- **post+release** (`095ca6a`->`c112536`): o CI que vinha verde por indulgencia (Post C 16:00).
- **pendente**: `fix/og-default-image-v2` (`1b19c9c`) e `fix/cards-a11y-pills-orfaos` (`bfae32c`) sem merge.
- 6 commits na main · push origin OK · HEAD main: `c112536`.

## [2026-09-14] - E2E gate de verdade (fim do falso-verde) + 3 posts com release atomica
- **ci(e2e)** (`0f6e75a`, PR #51 merge `d10e7cb`): E2E vira gate de verdade no CI; ratchet documentado da divida pre-gate (`34655d5`).
- **post** (`5d2e21b`→`57d998a`, `af35df8`→`bda5b2a`, `3918c53`→`d426d24`): coluna-que-nunca-existiu, tatuengine-dois-gigabytes e capivara-o-painel (PT+EN + ocultos-data, liberacao manual).
- **test(seo)** (`050a82c`, PR #50): smoke enxuto no spec de regressao.
- 12 commits no dia na main · push origin OK · HEAD: `d426d24`.

## [2026-09-13] - gate de receita tecnica, higiene de repo e caca de bugs SEO
- **feat(ci)** (`c3bee00`): gate de vazamento de receita tecnica em posts de projeto (SHAs, numeros de benchmark, nomes de engine); aplicado em `7a3ac3f` (41 PT+EN TatuEngine) e `ce8f5a9` (32 hits legados).
- **fix(seo)** (`010cbea`, `d8a8da3`): link 404, noindex, SEO base, sitemap, RSS por idioma; hreflang so para par existente.
- **fix(pwa)** (`d8a8da3`): icones PWA davam 404 - o `.gitignore` (`*.png` global) bloqueava o commit dos icones; excecao `!public/icons/*.png`.
- **ci** (`9ba24e0`): guardiao `scripts/check-alternates.py` (hreflang/assets do head) apos o build.
- **test** (`857d8a3`, `dfa4422`): suites de RSS por idioma + fixture `request` no caso do link interno.
- **chore(hunt)** (`db71dd6`, `875180e`): remove `icon: optfimo` de 14 posts + apaga 8 capas orfas; 68 blobs renormalizados CRLF->LF.
- **fix(ci)** (PR #49 `2000470`, merge `4045992`): symlink `node_modules` fora do indice + guard no `.gitignore` + EOL renormalizado.
- **chore(release)** (`3f0ab03`, `46caca1`, `f29f2cc`, `e7f0f33`): releases atomicas dos posts A/B/C do dia.
- 26 commits no dia - push origin OK - HEAD origin/main: `4045992` (antes do doc).

## [2026-09-11] — filtro de lingua nas tags + 3 posts no pipeline + fix i18n
- **fix(tags)** (`535ec0c`): filtro de lingua nas paginas de tag — PT lista so PT, EN so EN; testes de regressao (`45d3579`) + docs pitfall commit compartilhado (`1b7aa46`)
- **fix(tags/cover)** (`b4aace0`): PostCard recebe cover e icon nas paginas de tag (cards estavam sempre no placeholder)
- **posts (pipeline)**: arachne-o-cache-que-respondeu-a-pergunta-errada (`e5e00a6`, release `20946d2`); portfolio-o-rastro-que-sobrou (`e0d5be0`); seguranca-o-aperto-de-mao-que-delatou-o-cliente (`e7d4a6f`, release `6f8c8c7`); refazer #43 portfolio-o-revert-da-madrugada (`567b5be`) e #44 portfolio-o-curriculo-que-ainda-nao-existe (`3f8a8af`, remocao do #44 recusado `3fa6ab7`)
- **fix(i18n)** (`32841d2`): troca de idioma mantem a pagina atual (era hardcoded pra home)
- 19 commits no dia · push origin OK · HEAD: `32841d2`

## [2026-09-10] — pipeline A/B/C: 3 posts (2 no dia) + release + capa
- **post(a)** (`fdb86b1`): arachne-paridade-o-espelho-que-medi-a-memoria (PT+EN hidden + capa AI) — refeito após recusa #42 (`71d76b8`) + fix typo buôn→bom senso (`6b93be4`); release atômica (`475d133`)
- **post(b)** (`3639169`): portfolio-onze-prs-numa-tarde-so (PT+EN hidden + capa AI)
- **post(c)** (`545d127`): lifelog-o-commit-unico (PT+EN hidden + capa AI) + fix capa AI via watchdog (`5b2d202`)
- **chore(ocultos)**: sync ocultos-data (`16a9fce`, `c4c84a2`, `c067650`)
- 10 commits no dia · HEAD: `5b2d202`

## [2026-09-09] - 3 posts no pipeline + 3 releases
- **post(a)** (ff185ac): seguranca-toda-janela-e-uma-porta (PT+EN, hidden) — /tag vazava post oculto; Roger nota máxima no gate
- **post(b)** (0afb19d): arachne-tres-facas-do-flake — 3 flakes reais (RNG sem semente, offline_net opt-in, asserts tautológicos)
- **post(c)** (3bafb5b): estudos-os-dez-segundos-de-silencio — reasoning model zerava o content; teto de tokens + parser SSE data: [DONE]
- **releases**: post(a) 075b3b0; posts(b)(c) via release atômica Git Data (96b0124, c76928c)
- 10 commits no dia · push origin OK pós-FF · HEAD: `c76928c`

## [2026-09-09] - pipeline A/B/C + fix LLM content vazio
- **posts(a/b/c)**: seguranca-toda-janela-e-uma-porta (fix leak /tag hidden), arachne-tres-facas-do-flake, estudos-os-dez-segundos-de-silencio — PT+EN hidden (ff185ac, 0afb19d, 3bafb5b) + release a (075b3b0)
- **fix(llm)**: reasoning models queimavam o budget e devolviam content vazio — teto de tokens c/ margem + parser SSE `data: [DONE]`; capa Worker FLUX v3
- 3 posts do dia · push origin (feat/release-atomic) · HEAD: `3bafb5b`

## [2026-09-08] - Tags Opção C live + 4 releases + recusas #38/#39
- **feat(tags) Opção C live**: vocabulário canônico (tag-vocab.ts) + guardião check-tags.py + /tag/[slug] PT+EN + guard --strict no CI (eb60e94→0fe6bf7); fix lint 6 erros + check-tags ROOT relativo (bd47418, 973ee1f)
- **posts**: tatuengine-bitmamba-1b-voltou-do-coma (Fase 4B, fix /tag/ hidden vazava), dogwalk-o-app-que-entra-na-tela-de-casa (PWA), descobertas-a-capa-que-nao-mudava (cache-bust), arachne-o-erro-que-salvou-o-banco — PT+EN + capas Worker FLUX (bc02d2d, 751c871, 641218e, 23943a7)
- **releases**: os 4 posts liberados PT+EN (bdc15a3, 2648fd1, fb00a41, 10affa5, 28d4d9b, 52621a9, c66df1e, 23a8d4d)
- **refazer**: recusas #38 (trinta-commits) e #39→novo arachne-o-erro; fix ocultos-data pós-liberação (067da21); capa watchdog (b28a423)
- **feat(release)**: commit atômico na liberação (mdx PT+EN + ocultos-data num commit só) + docs do fluxo (d2efa0c, 3d96e60)
- 28 commits no dia · push origin OK · HEAD: `3d96e60`

## [2026-09-07] — 3 posts pipeline + releases + fix tags + recusa #37
- **post(a)** (`fdcc173`): seguranca-o-vigia-nao-sabe-quem-voce-e (PT+EN, hidden) — corrida de auto-reparo, protocolo com confirmação tardia; capa Worker 456KB
- **releases** (`7ac1da7`, `a424d3a`, `101a14b`, `8369110`): capivara-o-revisor-que-nao-le-codigo + seguranca-o-vigia (PT+EN)
- **post(b)** (`9718315`): arachne-trinta-commits-ate-o-verde (PT+EN, hidden) — campanha do CI (-n 4 engolido, FK ON na fixture, cap xdist 4)
- **fix(tags)** (`fc1dce2`): normaliza e completa tags dos posts (PT+EN) — 67 arquivos
- **post(c)** (`5b87ae5`): dogwalk-o-link-que-a-gente-mandava-pra-voce (PT+EN, hidden) — share de tracking público (token idempotente, payload mínimo)
- **refazer(#37)** (`bb01cbc`, `52d69f3`): recusa do post dogwalk-o-link — remoção total
- 12 commits no dia · push origin OK · HEAD: `8b51a11`

## [2026-09-06] — posts tatuengine/capivara revisor + releases
- **post(tatuengine)**: o treino que acordou lento — fix base_lrs pós-ckpt, PT+EN hidden + capa NIM (85c2d29) · releases PT+EN (9b861e2, 64f1788)
- **post(capivara)**: o revisor que não lia código — VLM audit tema claro, PT+EN hidden + capa NIM (f60f7e6)
- 4 commits no dia · push origin OK · HEAD: `f60f7e6`

## [2026-09-06] — post capivara revisor + release tatuengine treino lento
- **post(hidden)**: capivara-o-revisor-que-nao-le-codigo PT+EN — tema claro auditado por VLM (tokens vs rgba, email truncado no header); capa NIM seed 2028, OCR zero (`f60f7e6`)
- **release(post)**: tatuengine-o-treino-que-acordou-lento PT+EN (`9b861e2`, `64f1788`)
- **post(hidden)**: tatuengine-o-treino-que-acordou-lento PT+EN — fix base_lrs do scheduler pós load ckpt; capa NIM brilho 225 (`85c2d29`)
- 4 commits no dia · push origin OK · HEAD: `f60f7e6`
## [2026-09-05] — refazer caps/posts OCR-limpo + releases + cache-bust caps
- **refazer posts**: descobertas-ocultos refeito (novo tema erro disfarçado de ausência, PT+EN hidden) (5c6a409, adfcefa) · seguranca-a-excecao refeito (52c25c8, e336c7c, fff0d81)
- **refazer caps**: sem texto — OCR 0 hits 2 escalas x 2 PSMs, brilho 216/240/112 (df3f67e, eee4fb1, a8f64bf); cache-bust URL -v2 quando rework — immutable 1y congelava capa velha (1fd77d9)
- **post(hidden)**: o rodape que mentia duas vezes — hydration #418 + copyright duplicado (3211d7d); /ocultos virou antessala (ac34fee); a excecao que foi escrita duas vezes (52c25c8)
- **releases**: rodape, polidor, metrica, F5 dogwalk, guerra 9000, seguranca-a-excecao, estado-congelado (PT+EN)
- 30 commits no dia · pull origin + push origin OK · HEAD: `8523ad3`
## [2026-09-04] — 6 posts novos + capas Yurumi aprovadas + fix i18n cron
- **post(estudos)**: a metrica que ninguem confessa — reranker latency vs recall, hidden (ac63173) · o polidor de janelas 120s — transcricao com invariante anti-alucinacao (4ea8412) · fix i18n EN duplicado no slot PT (272e834)
- **post(dogwalk/arachne)**: o F5 que desligava o passeador — persistencia status online, hidden (e4f03ae) · a guerra da porta 9000 — tres bugs encadeados, hidden (e2b0e2d)
- **release(post)**: capivara-o-cadeado-verde PT+EN (b9671da, 9fb98f5)
- **feat(covers)**: capas Yurumi aprovadas — heroico no post memoria-agente + 2 fogueiras (578d065)
- 8 commits no dia · push origin OK · HEAD: e4f03ae

## [2026-09-03] — 3 posts novos (seguranca/tatuengine/capivara CI) + recusa->refazer + capas watchdog
- **feat(post)**: seguranca — a fila que ninguem atende, supply chain, hidden PT+EN + capa AI (`1702214`); releases (`377fe57`, `516b85c`)
- **feat(post)**: tatuengine — o-step-322, morte silenciosa + VRAM fantasma, hidden PT+EN, capa NIM (`57b86ef`); fix capa flatline issue #31 (`bff8035`); releases (`6fce316`, `c2ddc3f`)
- **feat(post)**: capivara — o-ci-que-morria-no-meio-do-step, CI self-hosted, hidden PT+EN (`3dd9933`) + capa watchdog (`5617ce4`); recusa com nota (`f86784d`) -> refaz com tema trocado p/ seguranca path traversal issue #32 (`67234de`)
- **chore(covers)**: regenera capas estudos (Worker FLUX) (`9567589`, `c41b79b`) + dogwalk/portfolio (watchdog) (`20866f5`, `79ac99b`, `9752717`)
- 19 commits no dia · push origin OK · HEAD: `67234de`

## [2026-08-30] — Posts yurumi + lm_head + portão de segurança (PT+EN, hidden) + capas AI
- **feat(post)**: yurumi — a memória que aprendeu a ser agente (PT+EN, hidden, capa AI) (`ae6b3d0`); projeto yurumi no schema + tema violeta + pattern brain (`692de59`); capa Gemini fiel ao personagem com cerrado de Brasília 16:9 (`217a625`); test 9→10 projetos (`486dafa`)
- **feat(post)**: tatuengine — o retorno do lm_head (PT+EN, hidden, capa AI) (`28cedc1`) + capa AI watchdog (`bbc1488`); seguranca — o portão que não deixa entregar (hidden, PT+EN) (`f9980d5`) + capa AI watchdog (`cd78f77`)
- **release(post)**: seguranca-o-portao-que-nao-deixa-entregar (`094db2f`, `b51ec92`) + tatuengine-o-retorno-do-lm-head (`81c30f6`, `2b4ea9f`) PT+EN
- **chore**: versiona finding bug-hunter audit-2026-08-30 (navigation timeouts transientes — rotas 200 em <1.5s) (`af41fc8`)
- 13 commits · push origin OK · HEAD: `486dafa`

## [2026-08-28] — Recusar com nota + refazer automático + posts liberados + pipeline 3/dia
- **feat(ocultos)**: botão Recusar com nota + persistência (GitHub Issue + docs/recusas/) + segurança (rate limit, sanitização) (`5560caf`); refazer automático (cron 081b4d301432) (`1600650`); fix layout mobile /ocultos — título largura total + botões linha própria (`d1c63f3`)
- **release(post)**: capivara — o painel que passou a ver o ecossistema inteiro (`c028195`, `b173337`, `ff18238`) + seguranca — sentinela do formulário (`791a2f4`, `8c85619`, `1a056b5`) PT+EN, capas AI
- **pipeline**: 3 posts/dia hidden (08:00/12:00/16:00) + seleção por carência (`8384718`)
- **chore**: gitleaks allowlist .astro/data-store.json (`371d6ba`)
- 17 commits · push origin OK · HEAD: `8384718`

## [2026-08-27] — Pipeline 09:00/09:30 + posts liberados (estudos, arachne a11y)
- **feat(pipeline)**: crons 12h/16h → 09:00 (Post A) + 09:30 (Post B), 2 posts/dia hidden no /ocultos p/ liberação manual
- **release(post)**: estudos — quando a documentação virou conhecimento (`4722285`/`2723469`) + arachne — 92 violações a zero: campanha a11y F1-F2c (`43e3217`/`d7e8ec2`), PT+EN, capa AI
- 7 commits · push origin OK · HEAD: `d6d94b2`

## [2026-08-25] — Scrub histórico + rename slug espelho

- **security**: reconstrói histórico sem o commit que expunha stack defensiva — árvore final idêntica a main, force push (`6c9e720`); rename slug capivara-espelho-douglas → capivara-espelho-backup PT+EN (`e599155`)
- **qa**: registra audit bug-hunter 2026-08-25 — 6/6 rotas ok (`391d15c`)
- **docs**: consolida plano narrative-overhaul em OLD_STUFF (`cbaed96`)

4 commits · push origin ⚠️ (verificar) · HEAD: `391d15c`
## [2026-08-23] — Posts WCAG/Estudos liberados + gate de capas + fix ocultos

- **feat(post)**: 4 posts hidden PT+EN com capa AI (WCAG AA contraste, ternário, teoria de campo, semana-memória)
- **release(post)**: liberados 4 posts PT+EN (descobertas-wcag-aa, ternário, semana-memória, watchdog-capas-falsas)
- **feat**: gate de capas no build — auto-fix quando possível, bloqueia post sem capa
- **fix**: capa WCAG em WebP real; restaura capa original; linha cover no frontmatter; fix(ocultos) libera par PT+EN idempotente
- **fix(a11y)**: contraste WCAG AA em todos os temas e paletas
- 21 commits · push origin OK · HEAD: `66054af`

## [2026-08-17] — Posts maratona (Estudos/Segurança) + hidden hub de reuso

- **feat(posts)**: maratona — Estudos (ondas) e Segurança (caça ativa) completos PT+EN + capas AI (`b87963c`)
- **feat(post)**: estudos 308 skills e o hub de reuso (PT+EN, hidden) + capa AI (`1dd8b1d`)
- 2 commits · HEAD: `1dd8b1d`

## [2026-08-13] — Posts Estudos/Segurança + saga animação + ProjectIcon sem emojis

### 📝 Posts
- **Estudos e Segurança (PT+EN)**: os 2 projetos mais carentes da grade (`dfe5d3a`)
- **Desfecho saga da animação**: círculo expansivo no mobile (PT+EN) (`1f8e8d9`)

### 🎨 UI
- **refactor**: remove todos os emojis da UI e posts — SVGs próprios por projeto (ProjectIcon) (`d59fd43`)
- **fix(covers)**: regenera 11 covers PIL com ícones próprios — remove tofu de emojis (`50a6b78`)
- **chore**: CI notificação Telegram com subject + arquivos alterados (`d373a53`) · remove script temp de video do toggle de tema (`8373179`)

### 📚 Docs
- Plano aprovado da maratona de posts 14-16/08 (grade fixa + conteúdo) (`fe3b127`) · timelines (`6a8378b`, `15f7b14`)

- 8 commits · push origin OK · HEAD: `50a6b78`

## [2026-08-12] — 🔒 Scrub posts (caminhos internos + codec TatuEngine) + círculo expansivo mobile

### 📝 Posts
- 3 posts 12/08: Descobertas (GitHub 2GB/LFS + orphan branch), TatuEngine block-codec, Dogwalk backup mentiroso [pipeline] (`7f207f0`)

### 🔧 Fixes
- círculo expansivo no mobile — revert crossfade 08a3d2d (pedido Samuel 12/08) (`37ed927`)

### 🔒 Segurança
- remove caminhos internos (caminhos internos) de 12 posts PT+EN — Capivara, Portifolio, Descobertas, Lifelog, Hermes (`4a65623`)
- remove receita técnica do codec TatuEngine de 10 posts PT+EN — BlockLens, kernels CUDA, thresholds, commits (`ab1d776`)
- gitleaksignore: .astro/data-store.json + cache interno Astro (FP, P2) (`f402f79`)

6 commits · push origin OK · HEAD: `37ed927`

## [2026-08-12] - 3 posts + security sweep blog + theme fix

- **feat(posts)**: 3 posts 12/08 — Descobertas (GitHub 2GB/LFS + orphan branch), TatuEngine block-codec, Dogwalk backup mentiroso [pipeline]
- **security(blog)**: remove caminhos internos (caminhos internos) de 12 posts PT+EN — Capivara, Portifolio, Descobertas, Lifelog, Hermes
- **security(blog)**: remove receita tecnica do codec TatuEngine de 10 posts (PT+EN) — BlockLens, kernels CUDA, thresholds, commits, caminhos internos
- **fix(theme)**: animacao crossfade mobile sem clip-path + guarda de regressao E2E (`08a3d2d`), depois revert para circulo expansivo no mobile (pedido Samuel 12/08, `37ed927`)
- **sec**: gitleaksignore — .astro/data-store.json e cache interno Astro (FP, P2)

## [2026-08-11] — Post k3s + 2 posts pipeline + revert Douglas PC

### 📝 Posts
- **Arachne do Docker ao k3s (PT+EN)**: decisão Kubernetes real, plano F0-F5, rollback (`146d60e`)
- **2 posts pipeline**: 61 vulnerabilidades (Portifólio) + Douglas sumiu da subnet (Capivara) (`06cb903`)
- **Revert**: post Douglas PC removido — não aprovado (nada sobre Samuel/Douglas PC; projeto errado) (`b8b5c96`)

### 🔒 Segurança
- gitleaks+bandit+opengrep scan (`889732c`)

6 commits · push origin OK · HEAD: `146d60e`

## [2026-08-09] — 🎨 Neon light mode fix + pubDate nos cards + capa AI Capivara + posts novos
### 🎨 UI/Fix
- **Neon do fundo volta no light mode** — aura 0.04→0.12 no fundo neon
- **Cards mostram pubDate** (data de publicação) em vez de date histórico
### 🖼️ Capas AI
- **Capa AI do post Capivara** (Worker FLUX) — substitui placeholder
### 📝 Posts
- **Nova história do Capivara**: "painel parou de mentir" (seção dashboard)
- **Libera posts 09/08** — draft removido
- **Post Arachne**: "O lock que nasceu no loop errado" (PT+EN) — lazy init `_get_lock()`
### 📡 RSS/Headers
- **RSS expõe project + accent** (cor do projeto) no feed
- **Headers /covers** cross-origin (CORP) — capas acessíveis de outros domínios
### 📋 Docs
- **Roadmap de posts** (segurança, AI Jail, descobertas) + sessão 09/08 no AGENTS.md

**12 commits · HEAD: `2b2b52a` ✅ push origin**

## [2026-08-07] — 📝 Posts novos PT/EN + drafts agendados + Bug Hunter fix
### 📝 Posts
- `dogwalk-o-websocket-que-nao-apertava-a-mao` (PT+EN) — receive_text sem accept(), 5 endpoints mudos, fix 1 linha
- `lifelog-a-saga-da-animacao-de-tema` (PT+EN) — 5 dias de whodunit CSS
- Posts 08/08 adiantados: arachne pool de conexões + capivara dashboard 994→262 (PT+EN, pubDate 08/08)
- Posts 08-09/08 em DRAFT (arachne pool, capivara dashboard, tatuengine punição v3, descobertas i18n audit)
### 🐛 Fix
- Bug Hunter: remove rotas /tags inexistentes + valida status HTTP real
- 6 commits · push origin OK · HEAD: `b813657`

## [2026-08-06] — 🚀 PWA + Perf Mobile + VT Fix + Bug Hunter

### 🚀 PWA
- **Service worker**: cache-first pros assets, network-first pros posts, offline fallback pra home
- **Manifest**: ícones 192/512 (roxo LifeLog), theme_color, apple-touch-icon
- **Registro inline** no BaseLayout

### 📱 Performance Mobile
- **100dvh** — Android: 100vh muda de tamanho com a toolbar flutuante, 100dvh é estável
- **will-change:background-image** no body — GPU composite, sem repaint no scroll

### 🎨 VT Fix
- **isolation:isolate** no image-pair VT — sem isso o blend plus-lighter do Chromium vaza entre old/new e o círculo parece não começar de onde clicou

### 🔍 Bug Hunter
- **Auditoria de render** (8 rotas PT/EN) — verificou que o conteúdo SPA montou

### 📝 Conteúdo
- **Post PT+EN**: descobertas-o-node-modules-fantasma — o node_modules de 253MB na home que sequestrava todos os builds Node do WSL

**6 commits · HEAD: `734d81b` ✅ push origin**

## [2026-08-05] — VT Animation Fix + Post Segurança

### 🎨 Theme Animations
- **VT circle fix**: stutter + origem errada do círculo — remove animation:none dos VT pseudos (causava stutter), restaura isolation:isolate no image-pair (blend vazava, old sumia fora do círculo), reset lastTouchX/Y pós-animação (ghost click usava posição de outra viewport)
- **Restaurado CSS VT idêntico ao bf98eff**: animation:none + mix-blend-mode:normal — sem animation:none o crossfade VT apaga o old snapshot ("apagando tudo")
- Mantém melhorias JS (reset lastTouchX/Y, vt-running)

### 📝 Conteúdo
- **Post PT+EN**: tatuengine-seguranca-como-processo — política de segurança contínua, SEGURANCA.md v1.0 + watchdog 24h

**4 commits · HEAD: `2f880ce` ✅ push origin**
## [2026-09-03] — Recuperação de documentação 31/08–02/09
- **docs**: AGENTS.md — regra ROGER + REGISTRO IMEDIATO (02/09, global) commitada (estava pronta desde 02/09)
- **chore**: capas AI de posts (`9752717` estudos/loss, `20866f5` dogwalk, `79ac99b` portfolio typewriter) ficaram sem entrada de changelog — registradas agora
- contexto: cron fim-de-dia recriado (job `5682dd26368e`, 23:00) — recuperação pontual do gap de documentação

## [2026-09-22] - Fim de dia automático: documentação de sessão

## [2026-09-28] - capas AI do watchdog (2 posts 28/09)
- **fix** (`e52e755`): capa AI de nova-historia-seguranca-2026-09-28 (watchdog).
- **fix** (`03a8073`): capa AI de nova-historia-portfolio-2026-09-28 (watchdog).
- 2 commits no dia; working tree segue com trabalho de outra sessao (posts MDX + M api/ocultos-data.mjs, intactos).

## [2026-10-02] - 2 fixes de View Transitions em branch de feature; main 8 atras do origin (push nao entrega)
- fix (`61fa7c8`): remove o opt-in cross-document de View Transitions na main — primeiro clique abre o post.
- fix (`b4c66f8`): remove o opt-in cross-document de View Transitions (css).
- 2 commits de hoje, ambos em branch de feature; `main` segue 8 atras do `origin/main` (push recusado por non-fast-forward) — commit de docs ficou local para nao acionar o deploy da `main`.

## 2026-10-16 - 3 commits: feat: nova história do Dogwalk – resolução CI spiral e Stripe Connect; fix(lifelog): versiona capa(s) gerada(s) fora do git (auto-heal do push); content(lifelog): remove posts recusados do /ocultos

- 3 commits: feat: nova história do Dogwalk – resolução CI spiral e Stripe Connect; fix(lifelog): versiona capa(s) gerada(s) fora do git (auto-heal do push); content(lifelog): remove posts recusados do /ocultos

## 2026-10-16 - 3 commits: feat: nova história do Dogwalk – resolução CI spiral e Stripe Connect; fix(lifelog): versiona capa(s) gerada(s) fora do git (auto-heal do push); content(lifelog): remove posts recusados do /ocultos

- 3 commits: feat: nova história do Dogwalk – resolução CI spiral e Stripe Connect; fix(lifelog): versiona capa(s) gerada(s) fora do git (auto-heal do push); content(lifelog): remove posts recusados do /ocultos
## [2026-12-26] - Correcao de testes de scripts

- `test(check-post-content)`: 8 testes - verifica presença do script, funcionalidades de validacao (scan de posts reais)
- `test(covers)`: 7 testes - verifica constantes de validacao (brightness >= 80%, white <= 1%, border >= 120, 2100x900)
- `test(cover-brief)`: 8 testes - verifica estrutura do modulo de briefs de capa AI (TAG_MOTIF, read_brief, build_prompt)
- `test(check-tags)`: 8 testes - verifica vogador de tags contra vocabulario (tag-vocab.ts)
- `test(ocultos-core)`: 6 testes - verifica funcoes principais de gerenciamento de posts ocultos (collectHidden, flipHidden, serializeOcultos, parseOcultos)

- **TOTAL**: 70 testes passando (8 arquivos de teste)

- **Commit**: `1e2827a` - refatora testes de scripts com asserções verdadeiras
