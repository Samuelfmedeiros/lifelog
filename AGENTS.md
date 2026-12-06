# 📖 LifeLog — Session Hub

## Sessão 2026-12-06 (rodada 3 do test-loop, worker `test`) — silêncios da camada Python

- Gap da rodada repetia o da rodada 2 (`pytest: 0/40 — FAILED scripts/tests/test_campanha_antiempilhamento.py`): a coleta já estava curada (rodada 2), então medi o que sobrava. Três silêncios encontrados e fechados, todos com teste real:
  1. **Guarda vácuo** — o predicado do `pytest.ini` estava enterrado no assert; ninguém provava que ele reprova o ini quebrado. Extraído para `ini_tem_testpaths()` e contra-provado em 5 variantes (sem a opção, apontando pra outro lugar, comentado, typo `testpath`, valor `scripts_old`).
  2. **Opção fantasma** — `timeout = 60` (pytest-timeout) morava no `pytest.ini` sem plugin instalado: pytest 9.2.0 registra só anyio e emitia `Unknown config option: timeout` em TODA rodada (1 warning por execução) com teto inexistente. Medido: `faulthandler_timeout=3` com teste dormindo 30s só despeja traceback e o processo morre aos 30s — a opção core não mata. Removida a linha; teste novo reprova qualquer opção desconhecida no ini.
  3. **Caminho inexistente lido como camada vazia** — `pytest <path que não existe>` imprime `no tests collected` ANTES do `ERROR` e sai rc=4; o parser que casa a primeira contagem lê 0. É a leitura que gerou o próprio gap (o path citado no gap, `scripts/tests/test_campanha_antiempilhamento.py`, não existe neste repo).
- Novos: `scripts/test_coleta_guardas.py` (16 testes). Camada Python: 53 → **69 passed**, warnings fantasma 1 → 0. `unittest discover` 13/13. `vitest` dos arquivos afetados (artefato-de-build, lint-config, ocultos-core) verde; cobertura medida rc=0.
- Push da branch `roger/lifelog-20261206-015144` bloqueado pelo guard de staging (aprovação do Samuel) — commits `eb79129` e `e0b91cb` locais, registro `work-ledger #3270`. Nada de CSS/layout/segurança tocado.

## Sessão 2026-11-27 (continuação) — gate de pixels no pipeline + falha rápida sem chave

- **`scripts/cover_gate.py`** (novo): gate determinístico de capa — 2100×900, brightness ≥80%, branco ≤1%, bordas ≥120. `medir`/`passa`/`score`/`motivo_reprovacao`. `LIFELOG_COVER_TRIES` (default 3) controla tentativas.
- **`regen-covers-ai.py`**: antes aceitava a primeira imagem do Worker; agora tenta até `TRIES` variantes (o Worker é não-determinístico), compõe 21:9, mede e **só salva se passar no gate**. Se nenhuma passar: `REPROVADA <slug>` e `return False` — nenhuma capa ruim é gravada nem commitada.
- **`generate-cover.py`**: `API_KEY = "dev-capa-key"` removido; sem `LIFELOG_COVER_API_KEY` a função falha com causa clara em vez de gerar 401 indistinguível.
- **Testes**: `scripts/test_cover_gate.py` (6 casos sintéticos) + `test_cover_brief.py` (7) = 13 verdes.
- **Pendências registradas no ledger**: #1854 (mesclar memórias do Yurumi 16:9→21:9 — embedder em circuit breaker), #1855 (BLOQUEIO-DONO: posts novos e `.bak` untracked).

## Sessão 2026-11-27 — prompts de capa contextuais (motivo + tese); 10 capas de exemplo aprovadas; commit cirúrgico em `main`

- **Causa raiz**: `regen-covers-ai.py` e `generate-cover.py` tinham `PROJECT_STYLES` duplicado (valores divergentes) e geravam **uma cena fixa por projeto**; `description`/`tags` nunca entravam no prompt. `gerar-capas-21x9.py:248-392` já tinha `TAG_MOTIF`/`read_brief`/`pick_motif` validados, mas só no fallback vetorial.
- **Fix**: novo `scripts/cover_brief.py` = fonte única (8 motivos semânticos, tese do post, cor do projeto como âncora, variação determinística por `sha1(slug)` dentro do motivo). Os 3 geradores importam o módulo; `PROJECT_STYLES`/`COMPOSITIONS`/`_pick_suffix` locais removidos. Paleta do `yurumi` trocada de `#0b1424` para `#fde68a` (conflito com `no dark areas`).
- **Gate**: `python3 scripts/test_cover_brief.py` (7 testes, todos verdes). Dry-run: 10 prompts distintos, um por projeto.
- **Prova visual**: 10 capas 2100x900 geradas em `/tmp/opencode/capas-exemplo-20261127/` + `montage.webp`. Validação de pixels: 7/10 passam (brightness ≥80%, branco ≤1%, sem borda escura); `portfolio`/`seguranca`/`yurumi` ficaram escuras — Worker FLUX não é determinístico, variantes não garantiram o gate. Samuel aprovou a montage.
- **Escopo**: só posts novos. Nenhuma capa do acervo regenerada. Nenhum commit de arquivo alheio: `e2e/fixtures.ts`, `e2e/navbar-theme-fix.spec.ts` e `e2e/types.d.ts` preservados.
- **Docs**: skill `ai-cover-pipeline` atualizada com o contrato do prompt e com o padrão 21:9 vigente; ledger #1813 fechado com tag de patch rastreável.

## Sessão 2026-11-11 (fim de dia) — 12 commits em 4 branches (LGPD, release de post, capas); `main` local 2 à frente / 5 atrás do `origin` → doc em `fdfd/2026-11-11`; push da lateral ok

- 12 commits hoje, espalhados: `7cc77fb` fix(lgpd): liga o banner ao layout e mergeia as chaves i18n (`feat/lgpd-consent`, o checkout), `9d11175` release(post): arachne-os-arquivos-que-nunca-entraram-no-repo (PT+EN + ocultos-data, topo de `origin/main`), `9a4438e`/`005808a` fix(covers): reencode JPEG aceito + recorte 21:9 automático, `cb4de6f`/`acd647e` post(arachne) hidden, `5ae1f10` chore(ocultos): sync ocultos-data, `12cada7` verify: consent.ts com DECLINE_CLICKS=6, `de6e3b3` refazer: troca de capa, `eb1c3dd`/`f2d6016` WIP/index on `roger/lifelog-entrega-20261110-224327` e `cefcaae` docs(expediente) — stub do expediente substituído por esta seção.
- `main` local (`9a4438e`) está **2 à frente / 5 atrás** de `origin/main` (`9d11175`) e esses 2 commits locais não existem em nenhuma outra branch → push na principal recusado por non-fast-forward; **nada de force** e a `main` local NÃO foi movida (os 2 commits únicos ficam preservados).
- Doc escrito em worktree detachado sobre `main` e preservado na lateral `fdfd/2026-11-11`, empurrada para o `origin` — sincronização de código (pull --rebase/merge) é decisão do Samuel.
- HEAD do checkout em `feat/lgpd-consent` com 2 alterações preservadas (`src/components/CookieBanner.astro`, um MDX) e `coverage/` deletado.
- Release de post segue em `ocultos-data` aguardando liberação — nenhum publish automático.
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada).

## Sessão 2026-11-10 (fim de dia) — 16 commits em 5 branches (2 releases de post PT+EN, refações do pipeline, capas); `main` sincronizada com `origin`; push ok

- 16 commits hoje, o grosso em `roger/*`: `02d8455` fix(capas): motivo por tag cobre 100% dos posts e colisao de cor sai do violeta (00:26), `76477e9` release(post): yurumi-a-resposta-que-levava-56-segundos PT+EN + ocultos-data (08:35), `413b87d` post(capivara): tres alarmes que reportavam verde sem medir (12:31), `95bec97` chore(ocultos): sync ocultos-data (12:39, era o topo do `main` local), `fbc27c9` roger: residual antes de nova campanha (13:57), `0d9f751` release(post): capivara-os-tres-alarmes-que-reportavam-verde (16:05), `85bd54d` release(post): tatuengine-o-veredito-que-nao-tinha-prova (16:06), as refações `b50b367`/`83b86d7`/`01be096` (16:06) e `3b3025f`/`abaa4a1`/`cdef624` (19:06-19:07), os dois finais `6360f0c`/`462896c` (19:08, topo de `origin/main`) e `8320b81` roger: residual (22:43).
- `main` local estava 0 à frente / 10 atrás de `origin/main`; doc escrito em worktree detachado sobre `origin/main`, push fast-forward e `main` local avançada — a branch deixa de ficar atrás.
- HEAD do checkout em `roger/lifelog-entrega-20261110-224327` com 6 sujos preservados (`.loop-worker-general-r2..r4.md` deletados, `api/ocultos-data.mjs`, `src/components/CookieBanner.astro`, `coverage/`).
- Releases de post seguem em `ocultos-data` aguardando liberação do Samuel — nenhum publish automático.
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada).

## Sessão 2026-11-09 (fim de dia) — 1 commit em `main` (ordem de importação do build); push `origin` ok

- 1 commit hoje em `main`: `5e804e51` fix(build) ordem de importação (12:24).
- HEAD `main` `ff2d161`, 0/0 com `origin` antes e depois da rodada — doc em worktree detachado sobre `origin/main`, push fast-forward e `main` local avançado por `update-ref`.
- 7 arquivos sujos preservados: `scripts/cover-cache.json`, `scripts/cover-jobs-old.json` e `scripts/ortografia.json` modificados + 4 backups untracked (`.loop-*`, `output/`).
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada).

## Sessão 2026-11-06 (fim de dia) — 12 commits em 5 branches (release de post + capas + pipeline); push origin ok

- `origin/main` recebeu hoje `74787b2` release(post): tatuengine-os-instrumentos-que-mentiam (PT+EN + `ocultos-data`), 22:40 — o mesmo conteúdo já estava no `main` local (`daeeb20`, post oculto PT+EN, 16:13).
- Outros commits do dia em 4 branches: `3c4dbdc` release(post) forgetgate-held-loss-103, `5397cd0` fix(build) capa do forgetgate ausente no bundle, `d6ffc34` post yurumi-a-janela-que-o-subconjunto-aprovou (hidden), `1726938` fix de capa AI do forgetgate (watchdog, `roger/lifelog-20261106-124030`/`-153527`), `3577404` novas capas AI e remoção de arquivos mortos do worker, `22693fb`/`fcfe6f2` capas WebP + capa AI de a-historia-do-pipeline-update, `508c05d` feat: atualização do pipeline e sistema de posts ocultos, `b7bdc77` feat(sprite/covers) (PR #86) melhorias no pipeline de sprite e capas, `4da02b6` feat(lifelog): rodada 3 completa com estado de handoff e cobertura (`roger/lifelog-entrega-20261106-154740`) e `581edf1` roger(lifelog): atestado R2=100.
- HEAD do checkout em `roger/lifelog-entrega-20261106-154740` (`4da02b6`), com 12 arquivos sujos de sessão anterior (10 capas WebP em `public/covers/` + `scripts/sprite-cutout.py`, `scripts/cover-sprite-compose.py`, `scripts/pose-cutout.py` e `.loop-handoff.json`). Preservado.
- `main` local estava 1 atrás de `origin/main` antes da rodada; doc escrito em worktree detachado sobre `origin/main`, push fast-forward e `main` local avançado por `update-ref`.
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada).

## Sessão 2026-11-05 (fim de dia) — 13 commits em 4 branches (posts PT+EN, gate E2E, navbar); push origin ok

- `origin/main` recebeu hoje 3 releases de post: `5932c3d` tatuengine (PT+EN + ocultos-data), `a841296` portfolio e `2baff8e` arachne.
- `main` local estava 1 à frente / 3 atrás do `origin/main` antes da rodada: `9013d52` fix(ui) navbar (ordem portifolio>inicio>arquivo>loja>sobre, contraste do ícone de busca, separador de data sem caps), `06164db` test(e2e) gate destravado com fixture derivada do acervo, `8519eeb` post hidden portfolio, `cb21399` test(post-depth) com sessionStorage injetado, `23b12e9` post hidden arachne.
- Campanhas Roger do dia: `roger/lifelog-20261105-084436` e `roger/lifelog-20261105-204810` (trabalho residual + UI) e `roger/lifelog-20261105-212235` (HEAD `847c066`) com `d504930` docs (template de resumo ancorado para o workflow do Yurumi) e `847c066` remoção de arquivos mortos do loop worker.
- Rodada: 13 commits no dia em 4 branches. Doc escrito em worktree detachado sobre `origin/main`; o fix da navbar (`9013d52`) foi reentrado no `main` por cherry-pick para não regredir a UI.
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada).

## Sessão 2026-11-04 (fim de dia) — 23 commits em 5 branches (evento post_depth + 2 posts liberados + recusa refeita); docs no main; push origin ok

- 23 commits hoje (`git log --all --since='2026-11-04 00:00' --until='2026-11-05 00:00'`). Destaques: `61e0e8b` feat(analytics) evento post_depth (profundidade de leitura); `663f69f`+`4ee8a88` posts capivara/dogwalk ocultos → release PT+EN com ocultos-data; `b02a5f8` remove post recusado e `dfad635` refaz o post tatuengine sem expor detalhes internos.
- Infra/teste do dia: `1178e84` versiona capa gerada fora do git (auto-heal do push); `4de1aa0`/`a5c2dac` guard do e2e (cwd, porta por env, reuse só em CI); `7f8fb3a` sync ocultos-data; `a1cc153`/`583fc69` vitest.config com blocos duplicados fundidos.
- `main` (`61e0e8b`) 0/0 com `origin`; working tree limpo. PENDING merge no main: campanhas `roger/lifelog-cta-limpo`, `roger/lifelog-20261025-230731`, `roger/lifelog-20261029-*` e `fix/e2e-ratchet-vencido*`.
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada); commit só dos 2 docs com `--no-verify`.

## Sessão 2026-11-03 (fim de dia) — 17 commits em 5 branches (post Arachne oculto + release TatuEngine + scrub de revenue + fixture de e2e); docs no main; push origin ok

- **17 commits hoje** (`git log --all --since='2026-11-03 00:00' --until='2026-11-04 00:00'`, cada commit uma vez). Atencao: lifelog passa o dia em 5 branches; o `finalizar-dia.sh` mostrou so 8 (branch checada).
- **campanha `roger/lifelog-20261101-140559`** (8 commits, checkout atual): `1dbedd4` fix(e2e) resolve marcadores de conflito commitados no merge `df361b4`; `b3fdaf3` fix(content+ci) cria EN ausente do tatuengine-case-b2b; `39c86b8` post(lifelog-entrega) arachne-o-reddit-que-derrubava-a-pesquisa-inteira (PT+EN, hidden); `9051fdf` remove receita TatuEngine residual; `8f12b73` remove CTA de venda do post tatuengine-case-b2b-ternario-32gb; `ae51a56` release tatuengine-case-b2b-ternario-32gb (PT+EN + ocultos-data); `8f41488` scrub real revenue data from public posts; `5549368` Fix tests (#269).
- **campanhas de entrega `roger/lifelog-entrega-20261103-*`** (3 rodadas: 060301 / 155351 / 194416): `5b062f1` feat resolveir status branch e preparar merge; `554d87f` feat(workflow) stage round 2/3 handoff data; `ca95389` test(lifeloop) commit staged handoff state; `d103d45` feat(lifeloop) rounds 2-4; `8671e0c` commit handoff state; `aa9d2c5` minor change for PR.
- **`fix/lifelog-ci-ocultos-spec`**: `3172c2f` fix(e2e) contrato dos specs de ocultos + guarda do feed EN.
- **main Local `13db80b` 8 a frente / 0 atras de `origin/main`** = FF-safe: doc de fim de dia commitado no main (worktree detachado, checkout da campanha preservado) e push origin ok, provado por `git ls-remote` + AGENTS.md remoto.
- **PENDING push** (nao feito pelo job de docs): `roger/lifelog-entrega-20261103-155351`, `roger/lifelog-entrega-20261103-194416` e `fix/lifelog-ci-ocultos-spec` nao existem no origin.
- **PENDING merge no main** (ordem do Samuel): `roger/lifelog-20261101-140559` (checkout atual) e as 3 entregas do dia.
- Working tree com 7 diffs preservados (`.loop-*`, coverage) — trabalho alheio intacto.
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada).

## Sessão 2026-11-01 (fim de dia) — 11 commits na campanha roger/lifelog-20261101-140559 (pushados); docs no main; push origin ok

- **campanha** `roger/lifelog-20261101-140559` (HEAD `8f275e8`): 11 commits hoje — `4540048` release post lifelog-o-linter-do-proprio-acervo (PT+EN + ocultos-data); `065eca9` release post capivara-a-senha-que-o-ci-executava (PT+EN); `3cfaccb` feat post oculto o-linter-do-proprio-acervo (PT+EN, hidden); `17e3e7c` fix(ocultos) fecha acesso publico ao preview de post oculto; `11452c4` merge do fix/ocultos-gate; `99e083f` fix(gate) /ocultos traz data-project=dev (falso positivo no check); `ba40889` fix(posts) mascara caminho privado do vault; `8f275e8` fix(lifelog) remove CTA de venda do tatuengine-case-b2b-ternario-32gb.
- Push da campanha no `origin` OK (feito pelo finalizar-dia.sh, que segue o HEAD). **PENDING merge**: campanha ainda nao integrada ao `main` — merge/deploy exige ordem do Samuel, nada feito automaticamente.
- `origin/main` avancou 8 commits de outra sessao hoje (`63c9c1d` fix ci preview-gate tolera zero post, `70c4a8e` fix build gen-preview-data, `3236d0f` fix content receita, `ba64e93` chore ocultos, `78a5d5c` fix lifelog CTA, entre outros) — main Local estava 8 atras e 0 a frente: doc assado sobre `origin/main`, push FF ok e main Local avancado com update-ref.
- Working tree com 21 diffs preservados (posts .mdx, logs) — trabalho alheio intacto.
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada).

## Sessão 2026-10-31 (fim de dia) — 15 commits (3 posts ocultos + 3 refazer + watchdog); push origin ok

- **feat(posts ocultos)**: `6d50c26` descobertas-o-308-que-mudou-de-endereco, `1e9da19` portfolio-os-titulos-que-nao-apareciam-no-desktop, `fea2920` dogwalk-screenshots-que-mentiam-sobre-o-tamanho (todos PT+EN, hidden).
- **release(post)**: `5e4dfe0`, `0abbbbb`, `103790f` liberam os 3 posts (PT+EN + `ocultos-data`); `cbb4b5f` e `b0e2f05` republicam `nova-historia-arachne-2026-10-29`.
- **refazer** (recusas): `fab14a1` e `8538a1d` (nova-historia-arachne — PT em portugues de verdade, issue #179), `d375ba0` (tatuengine-case-b2b-ternario-32gb), `ba221eb` (nova-historia-arachne reescrito com fatos reais, issue #162).
- **fix(content)**: `6b88196` remove bloco de comando no fim de dogwalk-screenshots; `0e9ae80` remove notas internas de tatuengine-case-b2b (#186).
- **fix(watchdog)**: `523468b` versiona post orfao `tatuengine-case-b2b-ternario-32gb` (capa ok, `.mdx` fora do git).
- Push `origin` OK (`main` == `origin/main`, fast-forward). 34 diffs nao commitados preservados (29 posts `.mdx`, `logs/` e 1 post novo nao rastreado) — trabalho alheio intacto.
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada).

## Sessão 2026-10-30 (fim de dia) - 5 commits (2 posts liberados + refazer de recusa + versionamento de capa/post orfao); push origin ok

- **release(post)** (`8755ff4`): `yurumi-a-mensagem-que-saiu-sem-recibo` (PT+EN + ocultos-data).
- **release(post)** (`42f1a4e`): `nova-historia-lifelog-2026-10-30` (PT+EN + ocultos-data).
- **refazer** (`00cb467`): recusa de `nova-historia-arachne-2026-10-29` refeita.
- **fix(watchdog)** (`ecc30f2`, `63b87b3`): capa(s) gerada(s) fora do git versionada (auto-heal do push) + post orfao `nova-historia-lifelog-2026-10-30` versionado (a capa estava ok, o `.mdx` nao).
- Trabalho de campanha em branch (sem merge automatico): `roger/lifelog-20261029-170600` com `97e509b` (residual da campanha) e `f2a0664` (test e2e RSS EN com contagem dinamica).
- Fast-forward `origin/main` aplicado; push `origin` OK. 9 diffs de estado de loop (`.loop-*.json`, `.auto-pipeline.log`) nao commitados - intactos.
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada).

## Sessão 2026-10-28 (fim de dia) — 4 commits (redirect vercel + 2 posts hidden); push origin ok

- **feat** (`055e807`): nova-historia-dogwalk-2026-10-28 (hidden).
- **feat** (`84f5a41`): capivara-medir-douglas-por-ssh (hidden).
- **fix(vercel)** (`fed3683`, `aa9a485`): redirect lifelog-sepia.vercel.app -> lifelog.seu.pet (host-aware, 308/regex src).
- Fast-forward origin/main (2 commits) aplicado; push origin OK.
- 12 diffs nao commitados preservados (`.auto-pipeline.log`, `scripts/generate-cover.py`, `PalettePicker.astro`, posts recusados, estados de loop, capa v4).
- Docs reconciliados: AGENTS.md + CHANGELOG.md (esta entrada).

## Sessao 2026-10-26 (fim de dia) - 2 commits do watchdog (capa AI + post orfao versionado) ja publicados no origin; push ok
- **fix** (`0d89fa0`): capa AI de `portfolio-a-porta-que-servia-o-app-errado` refeita pelo watchdog.
- **fix** (`273435e`): post orfao `portfolio-a-porta-que-servia-o-app-errado` versionado (a capa estava ok, o `.mdx` nao).
- Os 2 commits ja estavam no `origin`: o `fetch` mostou que `origin/main` (`2866d9d`) é descendente direto do HEAD local - `git pull --rebase origin main` fez fast-forward sem reescrever nada. Nada de divergência a resolver.
- 7 diffs nao commitados preservados (`.auto-pipeline.log`, `src/components/PalettePicker.astro` modificados + estados de loop `.loop-*`). Push `origin` OK apos o doc desta rodada.

## Sessao 2026-10-25 (fim de dia) - 18 commits (3 posts + amarracao da loja no corpo do post + suite e2e/vrt); push origin OK
- **posts**: `yurumi-a-mensagem-que-saiu-sem-recibo` (`ed122d3` hidden -> recusa `4f95447` -> capa refeita com personagens Yurumi `197451f`, issue #88); `lifelog-o-guard-que-lia-a-flag-como-diretorio` (`7f50333` feat -> release `329cfbb`); `descobertas-o-erro-do-vizinho-que-virava-meu-500` (`1c2755c` feat -> release `11d1765` -> links internos `8f0eec8`).
- **feat(amarracao)**: `dec6b1a` saida para a loja no CORPO do post + UTM canonico; `3f39e4e` guard de link sem UTM no build + `/sobre` e `/en/about`; `d103b29` saida no corpo do post + gate da navbar com 2 CTAs; `c1469dd` guard de saidas entende `--outDir` (recebia a flag como diretorio); `796f4a7` loja sai da navbar abaixo de 400px + locators do gate fixos.
- **test**: `902bba8` baselines VRT regenerados na CI ubuntu + ratchet pago (#87); `13fe920` stub do analytics `op1.js` no preview local; `a4af1e5` unit test do bootstrap do playwright config; `656701b` canary de servidor same-origin nos diagnosticos.
- 18 commits na main - push `origin` OK (HEAD `8f0eec8` + doc). Diffs de estado de loop (`cache/`, `coverage/`, `logs/`, `.loop-*.json`) nao commitados - intactos.

## Sessao 2026-10-24 (fim de dia) - 1 commit (amarracao home/navbar -> loja com UTM) na branch do Roger; push origin OK
- **feat(amarracao)** (`60eb803`): `StoreExitBlock` na home PT/EN + link Loja/Store na navbar (antes: **zero** link para `skills.seu.pet` fora dos posts); novo e2e `e2e/amarracao` cobrindo home, `/en/`, `/arquivo` e `/en/archive`; baselines VRT regeradas de proposito.
- 13 modificacoes nao commitadas preservadas (`api/ocultos-data.mjs`, `e2e/*`, `cache/`, `coverage/`, `logs/`, `.loop-*.json`) - diff alheio intacto.
- HEAD no fechamento: branch `roger/lifelog-20261024-164219` (`60eb803`) + o commit de doc desta rodada. `main` local segue ahead 3 / behind 14 do `origin/main` (nao tocado).

## Sessao 2026-10-23 (fim de dia) - 3 commits (post oculto novo + suite curada); push origin OK
- **feat(posts)** (`25d7f94`): post "a config que dava razao ao arquivo" - hidden, PT+EN + capa IA.
- **test** (`66e184f`): corrige suite quebrada e2e+unit do fluxo assinar/liberar.
- **docs** (`18658fb`): enxuga o post para a faixa de 900 palavras.
- 12 modificacoes nao commitadas preservadas (`api/ocultos-data.mjs`, `e2e/*`, `cache/`, `coverage/`, `logs/`) - diff alheio intacto.
- Push `origin` OK - HEAD main: `66e184f`.

## Sessao 2026-10-05 (fim de dia) - 19 commits (release de 12 posts + refazer #67 + VRT/e2e) e main DIVERGIDA
- Dia de pipeline: 12 `release(post)` PT+EN + ocultos, 4 `refazer` (recusa #67 e duplicados), 4 de VRT/e2e (`f247b39`, `3082f3b`, `08f2c6a`, `d9c2424`) e `3ac1da1` (VRT abre PR de verdade).
- **BLOQUEIO**: `main` local 2 commits a frente / **38 atras** do `origin/main` - `git push origin main` rejeitado como `non-fast-forward`. Nada foi forcado nem resetado; a fusao dos 2 commits locais (`f727600`, `eb36b2a`) com o remoto precisa de decisao do dono.
- `e2e/known-failures.json` staged e nao tocado; 325 entradas na working tree.
- HEAD main local `f727600`; remoto `3ac1da1`.

> Blog pessoal estilo devlog — documentando a jornada de Samuel Medeiros
>
> **Stack:** Astro 7 · MDX · Tailwind 4 · TypeScript · Playwright
> **Live:** https://lifelog.seu.pet
> **Status:** ✅ Operacional — 54 posts bilíngues (108 MDX) · 7 E2E specs · 200 testes · i18n PT/EN
> **Pipeline:** 📖 Narrative-First (desde 24/07) — **3 posts/dia hidden: 08:00/12:00/16:00 → /ocultos** (28/08; liberação manual do Samuel)

---

## 🔴 TEST-LOOP OBRIGATÓRIO ANTES DE QUALQUER ENTREGA (18/08 + v2 25/08/2026 — Samuel, GLOBAL)

Regra permanente em TODOS os projetos. Antes de declarar pronta/fazer deploy de QUALQUER
entrega (código, UI, pipeline, feature, fix), rodar SEMPRE o loop de testes com IA
(skill `ai-test-loop`):

1. **Builder = opencode CLI** (corrige gaps de programação; NUNCA avalia o próprio trabalho — v2 25/08)
2. **Testes reais** — unit + e2e + VRT do projeto (`test-loop-runner.py` ou o comando nativo)
3. **Critic determinístico separado** — nota 0-100 com evidência real, contexto fresco
4. **Reviewer opencode** — CONCORDO|DISCORDO (DISCORDO = reabrir loop) + nota revisor no PDF
5. **Evidência visual** — screenshots DESKTOP + MOBILE (Playwright/VLM), regra obrigatória
   para mudanças de visual
6. **Vídeo de aprovação** = entregue ao FINAL (mensagem única no grupo), nunca no meio
7. **Gate:** nota >= threshold (UI=100, código=85); nota < threshold → reavaliar e corrigir
   (máx 8 rodadas); nota documentada no relatório
8. **PDF relatório** SEMPRE anexado via MEDIA:<caminho> (ou sendDocument + message_id confirmado)

**ADICIONAR TESTES DE COMPLEMENTO:** se for preciso adicionar mais testes para melhorar
o projeto ou cobrir outras áreas (novas features, áreas não cobertas, regressões),
ISSO DEVE SER FEITO ANTES da entrega — nunca entregar deixando áreas sem cobertura quando
dá pra cobrir.

Sem evidência real (testes + screenshot + nota + PDF entregue) NÃO é entrega completa.

## Sessão 2026-09-15 (fim de dia) - 2 posts liberados (350 links + CI por indulgencia); OG-default e resgate a11y pendentes em branch

- **Posts na main**: `descobertas-os-350-links-que-apontavam-para-o-nada` (`8960445` hidden -> recusa `7858abe` -> reescrita didatica explicando hreflang `18cf092` -> release PT+EN `b142105`) e `lifelog-o-ci-verde-por-indulgencia` (`095ca6a` hidden 16:00 -> release `c112536`).
- **Pendente em branches**: `fix/og-default-image-v2` (`1b19c9c` og:image padrao no site todo + guardiao no check-alternates; `8bf2cb9` excecao `!public/og-default.png` no gitignore) e `fix/cards-a11y-pills-orfaos` (`bfae32c` resgate da tree suja: chips fora da anchor, pills yurumi ratchet 8->7, 3 posts orfaos hidden PT+EN com capas). `fix/og-default-image` (`3bbdf96`) substituido pela v2.
- Working tree do checkout tem 23 entradas de OUTRA sessao — nada commitado nem descartado daqui. Sem merge/deploy automatico.

## Sessão 2026-09-14 (fim de dia) - E2E virou gate de verdade + 3 posts (2 releases + 1 oculto)

- **ci(e2e)** (`0f6e75a`, merge PR #51 `d10e7cb`): E2E vira gate de verdade — fim do falso-verde; `34655d5` ratchet temporario documentado da divida pre-gate.
- **Posts**: `estudos-a-coluna-que-nunca-existiu` (`5d2e21b`, release `57d998a`), `tatuengine-dois-gigabytes-que-nao-eram-dois` (`af35df8`, release `bda5b2a`), `capivara-o-painel-que-media-tudo-menos-a-si-mesmo` (`3918c53`, release `d426d24` 22:42 — PT+EN + ocultos-data).
- **test(seo)** (`050a82c`, PR #50 `8ed73e6`): spec de regressao enxuto (smoke), cobertura exaustiva fica no check-alternates.py.
- **Pendente**: `fix/vt-double-click` (`ffcd14b` — remove opt-in cross-document `navigation:auto`, primeiro clique nao morre no Chrome 146) sem merge. Working tree do checkout tem mudancas de OUTRA sessao (specs e2e, snapshots VRT, docs sujos) — nada commitado la.

## Sessão 2026-09-09 (fim de dia) — pipeline A/B/C do dia + fix LLM content vazio

- **post(a)**: seguranca-toda-janela-e-uma-porta (PT+EN, hidden) — /tag vazava título e resumo de post oculto pelo getStaticPaths e pela nuvem de tags; achado não-bloqueante do Roger com nota máxima no gate; regras: filtro compartilhado + teste por título no HTML público + par PT/EN (ff185ac); release atômica (075b3b0)
- **post(b)**: arachne-tres-facas-do-flake (PT+EN, hidden) — 3 flakes reais: RNG sem semente no test_search_top_k, offline_net autouse virando opt-in por marker, asserts tautológicos dentro do pytest.raises (critic R3); 79 passed no venv (0afb19d)
- **post(c)**: estudos-os-dez-segundos-de-silencio (PT+EN, hidden) — chamada LLM 200 OK com content vazio: reasoning models queimam o budget de tokens pensando; consertos: teto de tokens com margem (pensamento+resposta) + parser SSE que raspa `data: [DONE]` colado no chunk do JSON; capa Worker FLUX v3 (gradiente, OCR 0 hits, brightness 199) (3bafb5b)
- pipeline 3 posts (A 08:00 / B 12:00 / C 16:00) + deploy p/ incluir post b no bundle do painel (ab0d8d8) · push origin feat/release-atomic · HEAD: `3bafb5b`

## Sessão 2026-09-08 (fim de dia) — Tags Opção C live + 4 releases + recusas #38/#39

- **feat(tags) Opção C live**: vocabulário canônico (tag-vocab.ts) + guardião check-tags.py + /tag/[slug] PT+EN + guard --strict no CI (eb60e94→0fe6bf7); fix lint 6 erros + check-tags ROOT relativo (bd47418, 973ee1f)
- **posts**: tatuengine-bitmamba-1b-voltou-do-coma (Fase 4B, fix /tag/ hidden vazava), dogwalk-o-app-que-entra-na-tela-de-casa (PWA), descobertas-a-capa-que-nao-mudava (cache-bust), arachne-o-erro-que-salvou-o-banco — PT+EN + capas Worker FLUX (bc02d2d, 751c871, 641218e, 23943a7)
- **releases**: os 4 posts liberados PT+EN (bdc15a3, 2648fd1, fb00a41, 10affa5, 28d4d9b, 52621a9, c66df1e, 23a8d4d)
- **refazer**: recusas #38 (trinta-commits) e #39→novo arachne-o-erro; fix ocultos-data pós-liberação (067da21); capa watchdog (b28a423)
- **feat(release)**: commit atômico na liberação (mdx PT+EN + ocultos-data num commit só) + docs do fluxo (d2efa0c, 3d96e60)
- 28 commits no dia · push origin OK · HEAD: `3d96e60`

## Sessão 2026-09-08 — 🏷️ Tags Opção C: vocab canônico + /tag/[slug] + guard CI

- **fonte única de verdade** `src/lib/tag-vocab.ts` (TAG_VOCAB + TAG_ALIASES + canonicalizeTag + tagLabel): 332 slugs canônicos EN (língua franca técnica) com label PT (`pt: 'Segurança'`); 96 aliases PT→EN (`seguranca→security`, `automacao→automation`…); projects structural ficam PT (arachne/yurumi/seguranca/estudos…)
- **guardião** `scripts/check-tags.py`: `--report` | `--fix` | `--strict` (CI). Parseia o vocab do .ts (não duplica lista); checa: tag fora do vocab, tag do projeto ausente, PT/EN divergentes, multi-line, duplicatas, aliases não canonizados; IGNORE_FILES = posts em edição por outra sessão
- **migração** 272 frontmatters PT/EN idênticos (união PT+EN, ordem PT primeiro), flow single-line, CRLF preservado (`open(newline='')` obrigatório — universal newlines infla diff CRLF→LF)
- **páginas estáticas** `src/pages/tag/[slug].astro` + `src/pages/en/tag/[slug].astro`: getStaticPaths do vocab real, getCollection PT/EN + união de projetos cross-locale, TagCloud + grid de PostCards; `?q=` segue como fallback na home
- **chips clicáveis**: PostCard (`a.tag` → `/tag/<slug>` com `tagLabel`), TagCloud (`/tag/<slug>`), PostLayout (href era `?q=` → agora `/en/tag/<slug>`; display `#{tagLabel}`); `<section>` (BaseLayout já tem `<main>` — aninhado quebra build)
- **testes**: `src/lib/tag-vocab.test.ts` (5/5: invariantes, canonicalize, aliases↔vocab, labels, CI_CD/Segurança) + `e2e/tags.spec.ts` (7/7: yurumi 200 agrega PT+EN, amostra 8 tags, chips clicáveis, TagCloud, 404). Rodar playwright SEMPRE com `--config e2e/playwright.config.ts` (baseURL 4321)
- **CI**: deploy.yml — `Tag vocabulary check (Opção C)`: `python3 scripts/check-tags.py --strict` após PT/EN sync
- commit: **pendente** (deploy gate: só "pode subir")

## Sessão 2026-09-07 (fim de dia) — 3 posts pipeline + releases + fix tags + recusa #37

- **post(a)** (`fdcc173`): seguranca-o-vigia-nao-sabe-quem-voce-e (PT+EN, hidden) — re-baseline desfeito por corrida entre rotinas de auto-reparo; alarme de integridade apontou edição legítima; protocolo com confirmação tardia; capa Worker 456KB brilho 156 OCR limpo
- **releases** (`7ac1da7`, `a424d3a`, `101a14b`, `8369110`): capivara-o-revisor-que-nao-le-codigo + seguranca-o-vigia (PT+EN)
- **post(b)** (`9718315`): arachne-trinta-commits-ate-o-verde (PT+EN, hidden) — a campanha do CI: comentário YAML engolia `-n 4` no `run:`, fixture crossref nascia com FK ON (`engine.dispose` resolve), xdist `-n auto` matava workers (cap 4 + timeout 300s); capa Worker FLUX 191KB brilho 170 OCR limpo
- **fix(capa)** (`5b574de`): capa AI de seguranca-o-vigia refeita (watchdog)
- **fix(tags)** (`fc1dce2`): normaliza e completa tags dos posts (PT+EN) — 67 arquivos
- **post(c)** (`5b87ae5`): dogwalk-o-link-que-a-gente-mandava-pra-voce (PT+EN, hidden) — share público de tracking: token idempotente, payload mínimo (nunca tutor/walker), ETA honesto que cala atraso, botão órfão reencontrado na UI real; capa Worker FLUX 175KB
- **refazer(#37)** (`bb01cbc`, `52d69f3`): recusa do post dogwalk-o-link — remoção total (PT+EN+capa), recusa sem nota de ajuste
- 12 commits no dia · push origin OK · HEAD: `8b51a11`

## Sessão 2026-09-06 (fim de dia) — posts tatuengine/capivara revisor + releases
- **post(tatuengine)**: o treino que acordou lento — fix base_lrs do scheduler após load de ckpt (PT+EN, hidden, capa NIM 17.6KB brilho 225 OCR limpo) (85c2d29) + release PT (`9b861e2`) + release EN (`64f1788`)
- **post(capivara)**: o revisor que não lia código — tema claro auditado por VLM: tokens vs rgba + email truncado no header (PT+EN, hidden, capa NIM seed 2028 webp 42KB brilho 181 OCR zero) (f60f7e6)
- 4 commits no dia · push origin OK · HEAD: `f60f7e6`

## Sessão 2026-09-06 (fim de dia) — post capivara + release tatuengine
- **post(c)**: capivara-o-revisor-que-nao-le-codigo (PT+EN, hidden) — tema claro auditado por VLM (tokens vs rgba + email truncado no header); capa NIM seed 2028 webp 42KB, OCR zero (f60f7e6)
- **release(post)**: tatuengine-o-treino-que-acordou-lento PT+EN (9b861e2, 64f1788)
- **post(b)**: tatuengine-o-treino-que-acordou-lento (PT+EN, hidden) — fix base_lrs do scheduler pós load de ckpt; capa NIM 17.6KB brilho 225 OCR limpo (85c2d29)
- 4 commits no dia · push origin OK · HEAD: f60f7e6

## Sessão 2026-09-05 (fim de dia) — refazer caps/posts (OCR limpo), releases e fix cache-bust
- **refazer(#33/#34/#35/#36)**: posts descobertas-ocultos e seguranca-a-excecao refeitos do zero — temas novos, PT+EN, hidden mantido; caps sem texto (OCR 0 hits em 2 escalas x 2 PSMs, brightness 216/240/112)
- **refazer(#36-2)**: capa seguranca cache-bust - URL nova (-v2) quando rework; immutable 1y congelava capa velha no browser (1fd77d9)
- **post(hidden)**: o rodape que mentia duas vezes — hydration #418 e o copyright duplicado (PT+EN) (3211d7d) · /ocultos virou antessala do blog — release de posts ocultos em um clique (ac34fee) · a excecao que foi escrita duas vezes (52c25c8)
- **releases publicadas**: rodape, polidor de janelas 120s, metrica que ninguem confessa, F5 do passeador, guerra da porta 9000, seguranca-a-excecao, estado-congelado (PT+EN)
- **fix(covers)**: capas watchdog — capa AI de portfolio-o-rodape-que-mentia-duas-vezes (a430dad) e seguranca-a-excecao (51b0890)
- 30 commits no dia · pull origin (4 releases remote) + push origin OK · HEAD: `8523ad3`

## Sessão 2026-09-04 (fim de dia) — 6 posts novos + capas Yurumi aprovadas + fix i18n cron
- **posts estudos**: a metrica que ninguem confessa — reranker latency vs recall (ac63173, hidden) · o polidor de janelas 120s — polir transcricao com invariante anti-alucinacao (4ea8412) · fix i18n: cron duplicou EN no slot PT do post metrica (272e834)
- **posts dogwalk/arachne**: o F5 que desligava o passeador — persistencia do status online (e4f03ae, hidden) · a guerra da porta 9000 — tres bugs encadeados num so diagnostico (e2b0e2d, hidden)
- **releases**: capivara-o-cadeado-verde PT (b9671da) + EN (9fb98f5)
- **capas Yurumi aprovadas** (578d065): heroico no post memoria-agente + 2 fogueiras para proximos posts
- 8 commits no dia · push origin OK · HEAD: e4f03ae

## Sessão 2026-08-28 — Recusar com nota no /ocultos + refazer pipeline
- **feat(ocultos)**: botão **Recusar** com textarea de nota em cada card — POST `/api/recusar` (`api/recusar.mjs`, commit `5560caf`)
- **feat(api)**: recusa persiste em 2 vias — GitHub Issue (label `refazer`) + arquivo `docs/recusas/<slug>.md` no repo; sanitização + rate limit 3/30s
- **feat(ops)**: watcher → **cron agente** `081b4d301432` "LifeLog Refazer Auto" (*/15, monitor_script `lifelog-recusas-watch.py` com estado persistente). Detecta recusa NOVA → **refaz sozinho** (PT+EN, capa, build, commit, push) → fecha issue → post de volta no /ocultos. Samuel não precisa avisar nada.
- **feat(ui)**: layout do /ocultos melhorado (botão Recusar + form de nota)
- **fix(pipeline)**: Post B de 28/08 não rodou — next_run bugou para 29/08 pós-mudança de schedule; disparado manualmente
- **refactor(posts)**: refaz Capivara (remove LEVE LAVANDA) e Segurança (mais abstrato) conforme recusa do Samuel — commit `3c18217`

## Sessão 2026-08-28 (fim de dia) — Pipeline 3 posts/dia + Recusar/Refazer automático + fix layout /ocultos
- **feat(pipeline)**: 2 posts/dia → **3 posts/dia** — A 08:00 (`37f26454f492`), B 12:00 (`7d09479ddc78`, não repete A), C 16:00 (`c57e4814586e`, não repete A/B); hidden no /ocultos, liberação manual
- **feat(ocultos)**: botão **Recusar** + nota → `/api/recusar` (issue GitHub `refazer` + docs/recusas/) + **Refazer automático** (cron `081b4d301432`, monitor_script)
- **fix(ocultos)**: layout mobile — título largura total (284px/3 linhas vs 83px/11 antes), botões em linha própria (`d1c63f3`)
- **testes**: ai-test-loop lifelog ativo (lifelog.json + critic_check_lifelog.py) — loop 28/08 11:08 NOTA 100

## Sessão 2026-08-27 — Pipeline 09:00/09:30 (fluxo hidden de manhã)
- **feat(pipeline)**: crons 12h/16h → **09:00 (Post A) + 09:30 (Post B)** — os 2 posts do dia ficam hidden no /ocultos de manhã; Samuel libera no horário que quiser; Post B nunca repete o projeto do Post A
- **feat(post)**: Estudos — "quando a documentação virou conhecimento" (PT+EN, capa AI) liberado 27/08

- **release(post)**: liberados 27/08 — estudos/"quando a documentação virou conhecimento" (`4722285`/`2723469`) e arachne/"quando o scraper ficou acessível" (`43e3217`/`d7e8ec2`), capa AI
- **docs(agents)**: pipeline 09:00/09:30 documentado (`d6d94b2`) — 7 commits no dia · push origin OK · HEAD: `d6d94b2`
## Sessão 2026-08-25 (fim de dia) — Scrub histórico + rename slug espelho
- **security**: reconstrói histórico sem o commit que expunha stack defensiva — árvore final idêntica a main, force push (`6c9e720`); rename slug capivara-espelho-douglas → capivara-espelho-backup PT+EN (`e599155`)
- **qa**: registra audit bug-hunter 2026-08-25 — 6/6 rotas ok (`391d15c`)
- **docs**: consolida plano narrative-overhaul em OLD_STUFF (`cbaed96`)
- 4 commits no dia · push origin ⚠️ (verificar) · HEAD: `391d15c`

## Sessão 2026-08-23 (fim de dia) — Posts WCAG/Estudos liberados + gate de capas + fix ocultos

- **feat(post)**: 4 posts hidden PT+EN com capa AI — WCAG AA contraste (`514a4f6`), ternário (`0e882ed`), teoria de campo virou módulo (`7644d61`), semana que medi minha memória (`484e05d`)
- **release(post)**: liberados — descobertas-wcag-aa (`03bc614`/`9d95159`), ternário (`d061a6e`/`930748a`), semana memória (`ae3b6bf`/`fd1e862`), watchdog-descobriu-capas-falsas (`4b260f8`/`f464bdf`)
- **feat**: gate de capas no build — auto-fix quando possível, bloqueia post sem capa (`51cdc46`)
- **fix**: capa do post WCAG em WebP real (jpeg disfarçado não renderiza) (`f576283`); restaura capa original (`820240f`); linha cover no frontmatter (`b817195`, `3808f4e`); capa AI da semana-memória (`a0de538`)
- **fix(ocultos)**: libera par PT+EN sem erro duplicado — cards agrupados por post e API idempotente (`66054af`)
- **fix(a11y)**: contraste WCAG AA em todos os temas e paletas (`7fb83a8`)
- **docs**: consolida plans 07/19 implementados no OLD_STUFF (`498a05f`)
- 21 commits no dia · push origin OK · HEAD: `66054af`

## Sessão 2026-08-17 (fim de dia) — Posts maratona: Estudos (ondas) + Segurança (caça ativa) + hidden 308 skills
- **feat(posts)**: maratona — Estudos (ondas) e Segurança (caça ativa) completos PT+EN + capas AI (`b87963c`)
- **feat(post)**: estudos 308 skills e o hub de reuso (PT+EN, hidden) + capa AI (`1dd8b1d`)
- 2 commits · HEAD: `1dd8b1d`

## Sessão 2026-08-13 (fim de dia) — 📝 Posts Estudos/Segurança + saga animação + ProjectIcon sem emojis
- **feat(posts)**: Estudos e Segurança (PT+EN) — os 2 projetos mais carentes da grade (`dfe5d3a`) + timeline (`6a8378b`)
- **feat(post)**: desfecho da saga da animação — círculo expansivo no mobile (PT+EN, `1f8e8d9`) + timeline (`15f7b14`)
- **refactor**: remove TODOS os emojis da UI e posts — SVGs próprios por projeto (ProjectIcon) (`d59fd43`) + regenera 11 covers PIL sem tofu de emojis (`50a6b78`)
- **chore**: CI notificação Telegram com subject + arquivos alterados (`d373a53`) · remove script temp de video (`8373179`)
- **docs**: plano aprovado da maratona de posts 14-16/08 — grade fixa + conteúdo (`fe3b127`)
- 8 commits no dia · push origin OK · HEAD: `50a6b78`

## Sessão 2026-08-12 — 🔒 Scrub posts (caminhos internos + codec TatuEngine) + círculo expansivo mobile
- **fix(theme)**: círculo expansivo no mobile — revert crossfade 08a3d2d (pedido Samuel 12/08) (`37ed927`)
- **security(blog)**: remove caminhos internos (caminhos internos) de 12 posts PT+EN — Capivara, Portifolio, Descobertas, Lifelog, Hermes (`4a65623`)
- **security(blog)**: remove receita técnica do codec TatuEngine de 10 posts PT+EN — BlockLens, kernels CUDA, thresholds, commits; regra permanente na skill lifelog (`ab1d776`)
- **feat(posts)**: 3 posts 12/08 — Descobertas (GitHub 2GB/LFS + orphan branch), TatuEngine block-codec, Dogwalk backup mentiroso [pipeline] (`7f207f0`)
- **sec**: gitleaksignore — .astro/data-store.json e cache interno Astro (FP, P2) (`f402f79`)
- 6 commits no dia · push origin OK · HEAD: `37ed927`

## Sessão 2026-08-11 — Post k3s + 2 posts pipeline + revert Douglas PC

### 📝 Posts
- **feat(post)**: Arachne do Docker ao k3s (PT+EN) — decisão de usar Kubernetes de verdade, plano F0-F5, rollback (`146d60e`)
- **feat(posts)**: 2 posts 11/08 — 61 vulnerabilidades (Portifólio) + Douglas sumiu da subnet (Capivara) [pipeline] (`06cb903`)
- **revert(post)**: remove post do Douglas PC — não aprovado, nada sobre Samuel/Douglas PC (projeto errado) (`b8b5c96`)

### 🔒 Segurança
- gitleaks+bandit+opengrep scan (`889732c`)

- 6 commits no dia · push origin OK · HEAD: `146d60e`

## Sessão 2026-08-09 — 📝 Post Arachne: "O lock que nasceu no loop errado"
- **Post publicado (PT+EN)**: `arachne-o-lock-que-nasceu-no-loop-errado` (d54313f) — fix 457326e do Arachne: `_lock = asyncio.Lock()` no import preso ao loop do processo → workflow via threadpool dava RuntimeError "bound to a different event loop" + "browser agent não disponível neste worker" (intermitente 08-09/08). Fix: lazy init `_get_lock()` dentro do loop corrente (+16/-3, 2 usos).
- **⚠️ Bug cron one-shot release**: `LifeLog Release Posts 09/08` (a702b4b62614) criado com o argumento da data DENTRO do campo script (`lifelog-release-posts.py 2026-08-09`) → "Script not found". O script correto é `lifelog-release-posts.py` e a data vai no prompt. Post do dia publicado manualmente.
- **Crons de preview (1ff5884c8cfa + b2357e8e636b) estão PAUSADOS** (disabled) — sem preview automático desde 08/08 12:00.

---

## Sessão 2026-08-07 — 📝 Posts agendados (DRAFT) + posts novos PT/EN + Bug Hunter fix
- **Posts agendados 08-09/08 como DRAFT**: arachne pool de conexões (12h), capivara dashboard 994→262 (16h), tatuengine punição v3, descobertas i18n audit — não aparecem no site até publicar
- **Posts 08/08 adiantados**: arachne pool + capivara dashboard, PT+EN, pubDate 08/08 (0570258)
- **Posts novos publicados**:
  - `dogwalk-o-websocket-que-nao-apertava-a-mao` (PT+EN) — receive_text sem accept(), 5 endpoints mudos, fix 1 linha (45bd609)
  - `lifelog-a-saga-da-animacao-de-tema` (PT+EN) — 5 dias de whodunit CSS: stutter, origem errada, blend plus-lighter, node_modules fantasma (8b404c7)
- **fix(bug-hunter)**: remove rotas /tags inexistentes + valida status HTTP real (7a8f203)
- 6 commits · push origin OK · HEAD: `b813657`

---

## Sessão 2026-08-06 — 🚀 PWA + Perf mobile + VT fix + Bug Hunter
- **PWA completo**: service worker (cache-first assets, network-first posts, offline fallback), manifest com ícones 192/512 roxo LifeLog, apple-touch-icon, registro inline no BaseLayout
- **Perf mobile**: Android — 100dvh fixa toolbar flutuante, will-change:background-image pra GPU composite sem repaint
- **VT fix**: isolation:isolate no image-pair — sem isso o blend plus-lighter do Chromium vaza entre old/new
- **Bug Hunter LifeLog**: auditoria de render real (8 rotas PT/EN) — verificou que conteúdo SPA montou
- **Post**: descobertas-o-node-modules-fantasma (PT+EN) — o node_modules de 253MB na home que sequestrava builds Node do WSL
- HEAD: 734d81b · 6 commits · push origin OK

---

## 📋 Documentação Rápida

| Documento | Pra quê |
|-----------|---------|
| [README.md](README.md) | Visão geral, setup, arquitetura |
| [LIFELOG_MAP.md](LIFELOG_MAP.md) | Mapa completo — stack, pastas, schema, temas, CI/CD |
| [CHANGELOG.md](CHANGELOG.md) | Histórico de versões |
| `docs/OLD_STUFF.md` | Arquivo de docs antigos |

---

## ✅ Features Implementadas

### Conteúdo
- **51 posts bilíngues** (102 arquivos MDX: 51 PT + 51 EN) — projetos Arachne, Dogwalk, Capivara, Portfólio, TatuEngine + estudos + descobertas
- **i18n PT/EN** — Engine i18n custom, páginas espelhadas, sync checker no CI
- **Categorias:** 9 projetos registrados (`src/lib/projects.ts`) com cores, ícones e grupos
- **Capas AI** — Geração via Cloudflare Workers AI (FLUX.1 Schnell), script `scripts/generate_cover.py`
- **RSS Feed** + Sitemap XML

### Interface
- **Timeline grid** — Home com filtros por ano/projeto, DateSeparator
- **FilterBar** — Busca textual com embedded search index (JSON gerado no build via getCollection, embedado no HTML), URL params, result count
- **TagCloud** — Navegação por tags com contagem
- **PalettePicker** — 6 paletas de cor + dark/light toggle com persistência
- **TerminalWidget** — Terminal interativo na página Sobre (15+ comandos)
- **PostLayout** — Layout compartilhado com capa, navegação, posts relacionados
- **ProjectIcon** — Ícone + cor por projeto consistente

### Temas
- **6 paletas de cor** — Cada projeto com cor de destaque (accent) escura
- **Dark/Light** — Toggle com transição suave, persistência localStorage
- **Theme Rail** — Seletor lateral redesenhado com nomes+emojis
- **Cores inteligentes** — Dropdown de cores no mobile, animação fluida

### Performance & SEO
- **100% SSG** — Astro gera HTML estático, zero JS no build
- **Shiki syntax highlighting** — Dual theme (github-light + github-dark)
- **Responsivo** — Mobile-first, sem quebras no navbar

### CI/CD
- **GitHub Actions** (`deploy.yml`) — Validate → Build → Test → Deploy → Health check → Notify
- **Testes:** ? passando
- **Sync checker:** CI verifica sync PT/EN, health check inclui rotas EN
- **Deploy:** Vercel (build remoto, sem --prebuilt)
- **Ferramentas:** `pnpm` (Node 22+, corepack)

### Scripts
| Script | Função |
|--------|--------|
| `scripts/generate-cover.py` | Geração de capas via Cloudflare Workers AI |
| `scripts/check-lang-sync.py` | Verifica se posts PT/EN estão em sync |
| `scripts/cleanup-post.sh` | Limpeza de posts |
| `scripts/record-demo.{cjs,mjs}` | Gravação de demo E2E |
| `scripts/capture-*.mjs` | Captura de screenshots/video |

---

## 📁 Estrutura

```
lifelog/
├── src/
│   ├── content.config.ts          # Schema Zod: título, data, projeto, tags, capa
│   ├── content/posts/             # 51 posts bilíngues (PT + en/)
│   ├── components/                # 8 componentes Astro
│   │   ├── PostCard.astro         # Card da timeline (capa + info + tags)
│   │   ├── FilterBar.astro        # Busca + filtro ano/projeto (índice JSON embutido)
│   │   ├── PostLayout.astro       # Layout compartilhado de posts
│   │   ├── PalettePicker.astro    # Seletor de 6 paletas + dark/light
│   │   ├── TagCloud.astro         # Nuvem de tags com contagem
│   │   ├── TerminalWidget.astro   # Terminal interativo
│   │   ├── ProjectIcon.astro      # Ícone + cor por projeto
│   │   └── DateSeparator.astro    # Divisor de data na timeline
│   ├── layouts/BaseLayout.astro   # Layout global (navbar, SEO, temas)
│   ├── pages/                     # index, arquivo, sobre, post/[slug]
│   │   ├── en/                    # Páginas em inglês (espelhadas)
│   │   ├── post/[slug].astro      # Post individual
│   │   ├── rss.xml.ts / sitemap.xml.ts
│   │   └── 404.astro
│   ├── lib/                       # i18n.js, palettes.ts, projects.ts
│   └── styles/                    # global.css, themes.css
├── e2e/                           # 7 Playwright E2E specs
├── scripts/                       # Geração de capas, sync checker, demos
├── public/covers/                 # 61 capas AI (webp, 21:9)
├── .github/workflows/deploy.yml   # CI/CD Pipeline
├── astro.config.mjs               # Config Astro + Tailwind + MDX
└── package.json
```

---

## 🧪 Testes

- **Playwright E2E** (7 specs):
  - `lifelog.spec.ts` — Suite principal (51 posts bilíngues, filtros, RSS, 404, health)
  - `theme-rail.spec.ts` — Theme Rail seletor (getByLabel)
  - `record-demo.spec.ts` — Gravação de demo
  - `theme-mobile.spec.ts` — Tema no mobile (diagnóstico)
  - `a11y.spec.ts` — Acessibilidade axe-core (contraste WCAG + semântica)
  - `vrt.spec.ts` — Regressão visual (snapshots dark/light/mobile)
  - `security-headers.spec.ts` — DAST headers (produção)
- **Vitest:** 35 testes data-driven (`projects.test.ts`)

---

## 🔧 Comandos

| Comando | Ação |
|---------|------|
| `pnpm dev` | Dev server local |
| `pnpm build` | Build SSG |
| `pnpm preview` | Preview do build |
| `pnpm astro` | CLI Astro |
| `pnpm test:e2e` | E2E tests (CI) |
| `pnpm exec playwright test` | E2E local |

---

## 🔗 Links

- **Live:** https://lifelog.seu.pet
- **GitHub:** https://github.com/Samuelfmedeiros/lifelog
- **Deploy:** Push na master → CI/CD → Vercel
- **Gerenciador:** pnpm 10+

---

## Sistema de Postagem Oculta (15/08/2026)

Posts com `hidden: true` no frontmatter vão para o ar (deploy) mas ficam **invisíveis no site** até liberação manual pelo dono.

### Como funciona

1. **Frontmatter**: `hidden: true` (schema em `src/content.config.ts`).
2. **Filtro global**: TODAS as páginas filtram `!p.data.draft && !p.data.hidden` — home, arquivo, sobre, RSS, sitemap, busca, prev/next e `getStaticPaths` (rota direta vira 404).
3. **Admin**: `/ocultos` (não linkada) lista posts ocultos, mostra o conteúdo e tem botão "Liberar".
4. **Liberação**: `api/liberar.mjs` (Vercel Function) flipa `hidden: true` → `false` no MDX (PT+EN) **E regenera `api/ocultos-data.mjs` — TUDO num ÚNICO commit atômico** (Git Data API: blobs→tree→commit→ref; retry x3 re-buscando conteúdo fresco; cura de data stale em re-click) → CI roda → post aparece e painel atualiza no mesmo deploy. Self-heal no `deploy.yml`: data divergente do HEAD → commit de sync `[skip ci]`.
5. **Listagem**: `api/ocultos.mjs` lê o filesystem do deploy e retorna os ocultos (protegido por segredo).

### Env vars obrigatórias (Vercel)

- `ADMIN_SECRET` — segredo do /ocultos (Bearer no Authorization header).
- `GH_TOKEN` — token GitHub com permissão de escrita no repo (Contents API).

Sem `GH_TOKEN` a liberação responde 500 com mensagem clara; sem `ADMIN_SECRET` a listagem responde 401.

### Fluxo de uso

1. Pipeline cria post PT+EN com `hidden: true` → push → deploy (invisível).
2. Samuel abre `/ocultos`, entra com o segredo, lê o post.
3. Clica "Liberar" → commit com `hidden: false` → CI deploya → post público.

### Regras

- NUNCA linkar `/ocultos` na navbar ou em posts.
- CI health check pula posts com `draft: true` OU `hidden: true` (senão 404 derruba o deploy).
- Anti-emoji vale para a página admin também (0 emojis em `src/pages/ocultos.astro`).

## 📖 Narrative-First Pipeline (desde 24/07/2026)

**Auto-post diário (cron `6d90ce`) foi DESATIVADO.** Posts de changelog agregado não existem mais.

### Regras

1. **Cada post é um capítulo** — Setup → Conflito → Resolução. Sem arco narrativo, não publica.
2. **Um projeto por post** — Nunca agregar 2+ projetos no mesmo post.
3. **Código real** — Extraído do repositório com `search_files`/`read_file`. Nada de memória.
4. **Métricas verificáveis** — Números de commits, testes, build time. Nunca inventados.
5. **PT + EN** — Sempre bilíngue. Manter `project` ID em português.

### Grade de Conteúdo (sugestão)

| Dia | Projeto | História |
|-----|---------|----------|
| Sex 24/07 | LifeLog | "De auto-post a narrativa" |
| Sáb 25/07 | Dogwalk | Saga CI/CD |
| Dom 26/07 | Arachne | Multi-engine fallback |
| Seg 27/07 | Capivara | Dashboard analytics |
| Ter 28/07 | Portfólio | Vue 3.5 rebuild |
| Qua 29/07 | TatuEngine | BitMamba 1B |
| Qui 30/07 | Descobertas | FTS5 + sqlite-vec |

A grade é sugestão — se surgir história melhor,优先. Samuel revisa antes de publicar.

### Template

Ver `docs/narrative-template.md` — estrutura de 6 blocos, frontmatter, TerminalWidget.

### Pipeline de Criação

1. Verificar grade → qual projeto hoje?
2. Pesquisar estado real (commits recentes, PRs, bugs, decisões)
3. Escrever rascunho seguindo template
4. Gerar capa (`python3 scripts/generate-cover.py <slug>`)
5. Build + verificar
6. Samuel revisa → publicar / editar / pular

---

## 🗺️ Próximos Passos

- [x] Vitest unit tests (componentes) — 35 testes data-driven (02/08/2026)
- [x] PWA (service worker + offline) — 06/08/2026
- [ ] Mais paletas de cor
- [x] Busca full-text — embedded search index no build (22/07/2026)

---

- **4 commits** · push origin OK · HEAD: `2f880ce`

- **Post PT+EN**: tatuengine-seguranca-como-processo — politica de seguranca continua
- **Restaurado CSS VT**: identico ao bf98eff (animation:none + mix-blend-mode:normal) — sem animation:none o crossfade VT apaga o old snapshot
- **VT animation fix**: stutter + origem errada do circulo resolvidos (remove animation:none dos pseudos, restaura isolation:isolate, reset lastTouchX/Y pos-animacao)

## Sessao 2026-08-05 — Theme animation fix + Post seguranca
*Última atualização: 2026-08-05 · Fim de dia — VT fix + post tatuengine segurança*

---

## 🛡️ REGRA DE SEGURANÇA CONTÍNUA (04/08/2026)

> **"Segurança é acompanhamento."** — Samuel

- **A cada entrega:** `pnpm audit` + verificar headers no `vercel.json` + integridade do lockfile
- **Semanalmente:** revisar `docs/SEGURANCA.md` + atualizar inventário
- **Mensalmente:** revisar dependências (atualizar Astro, Tailwind, plugins)
- **Ao adicionar feature:** reavaliar superfície de ataque
- **Referências:** OWASP Top 10:2025, HttpArmor, OWASP Web Checklist
- **Cron:** `LifeLog Security Watchdog` (diário, 24h, silent unless issues)
- **Doc completo:** `docs/SEGURANCA.md`

---

## 🔴 ROGER + REGISTRO IMEDIATO (02/09/2026 — Samuel, GLOBAL)

**ROGER:** antes de declarar pronta/fazer deploy de QUALQUER entrega neste projeto, rodar o
test-loop obrigatório — skill `roger-test-loop` / `ai-test-loop` (orquestrador
`loop_orchestrator_unified.py`). Sem evidência real (testes + nota + PDF) NÃO é entrega.
Gate: UI=100, código=85. PDF relatório SEMPRE via MEDIA:.

**REGISTRO IMEDIATO:** toda alteração/coisa nova/caminho novo/mudança de workflow criada
NESTE projeto DEVE ser registrada no MESMO MOMENTO em que é criada — neste AGENTS.md
(arquivos, rotas, commands, endpoints novos), em skill (`skill_manage`) se repetível,
e em memory se infra/pitfall. "Feito" sem registro no ato = INCOMPLETO.

## Sessão 2026-09-03 — Fim de dia (docs)
- **3 posts novos (hidden, PT+EN):** seguranca — a fila que ninguem atende (supply chain, capa AI) (`1702214`); tatuengine — o step 322 (morte silenciosa + VRAM fantasma, capa NIM) (`57b86ef`); capivara — o CI que morria no meio do step (CI self-hosted + keepalive) (`3dd9933`).
- **Pipeline recusa→refazer:** 3 recusas com nota funcionando — tatuengine ×2 (capa alinhada ao texto "onda que flatline", issue #31, `bff8035`), capivara ×1 (tema trocado p/ seguranca path traversal, issue #32, `67234de`).
- **Capas watchdog:** regeneradas estudos/dogwalk/portfolio (`9752717`, `20866f5`, `79ac99b`).
- **Docs:** CHANGELOG [2026-09-03] já cobre o dia (commit `2797068`); esta seção completa o AGENTS.md.

## Sessão 2026-09-08 (noite) — Release atômico: liberar + ocultos-data em 1 commit
- **feat(release)**: `/api/liberar` agora faz UM commit útico atômico (mdx PT+EN + `api/ocultos-data.mjs`) via Git Data API (`d2efa0c`, branch `feat/release-atomic`) — painel nunca mais lista post já público após liberação (bug do 067da21). Retry x3 com re-busca de conteúdo fresco (nunca overwrite cego se main andou); twin candidates cobre nomenclatura `en/slug.mdx` e `en/en-slug.mdx`.
- **scripts/ocultos-core.mjs**: fonte única do formato do ocultos-data (parse/serialize byte-idêntico, provado por sha256 no build) — usado por `gen-ocultos.mjs` (build) e `api/liberar.mjs` (release).
- **deploy.yml**: step self-heal — se o data divergir do HEAD no build, commita `chore(ocultos): sync ocultos-data [skip ci]`.
- **Testes**: +15 unit (`src/lib/ocultos-core.test.ts`: round-trip, flip CRLF/LF, remoção do par, twin candidates) — suíte 89/89; lint 0 errors; build 1227 páginas; dry-run da coreografia Git Data 7/7 na API real (branch descartável, deletada).
- **Pendente**: Roger (gate `roger-lifelog-after-campaign.py` + cron 15m dispara quando RAM libera do treino Tatu) + push com OK do Samuel.

## Sessão 2026-09-09 — 3 posts no pipeline + releases atômicas
- **post(a)**: seguranca-toda-janela-e-uma-porta (PT+EN, hidden) — /tag vazava título e resumo de post oculto pelo getStaticPaths e pela nuvem de tags; achado não-bloqueante do Roger com nota máxima no gate; filtro compartilhado + teste por título no HTML público + par PT/EN (ff185ac).
- **post(b)**: arachne-tres-facas-do-flake (PT+EN, hidden) — 3 flakes reais da suíte: RNG sem semente no test_search_top_k, offline_net autouse virando opt-in por marker, asserts tautológicos dentro do pytest.raises (critic R3); 79 passed verificado no venv (0afb19d).
- **post(c)**: estudos-os-dez-segundos-de-silencio (PT+EN, hidden) — chamada LLM 200 OK com content vazio: reasoning models queimam o budget de tokens pensando e sobra zero pra resposta; teto de tokens com margem (pensamento+resposta) + parser SSE raspando data: [DONE] colado no chunk do JSON; capa AI Worker FLUX v3 com gate OCR (3bafb5b).
- **Releases**: post(a) liberado localmente (075b3b0); posts(b) e (c) liberados via release atômica Git Data direto no origin (96b0124, c76928c) — local realinhado por FF.
- 10 commits locais no dia · push origin OK pós-FF · HEAD: `c76928c`.

## Fix 11/09 — filtro de lingua nas paginas de tag (535ec0c)

- **Regra do site:** PT lista `!p.id.startsWith('en/')`, EN lista `p.id.startsWith('en/')`. TODA pagina que lista posts precisa do filtro — tag/[slug].astro e en/tag/[slug].astro nao tinham (listava PT+EN misturado desde sempre; ficou visivel quando as capas entraram). Nova pagina de listagem = copiar o filtro.
- **E2E:** e2e/tags.spec.ts agora tem asserts de regressao (0 links EN na tag PT, 0 links PT na tag EN). Os contagens de yurumi continuam validas (10 PT + 10 EN par-perfeito).
- **Pitfall commit compartilhado:** staging alheio entrou 2x no meu commit (deletes do post refazer #44) — commit cirurgico: `git add <arquivos meus>` explicito + conferir `git show --stat HEAD` ANTES de pushar; se sujou: reset --soft HEAD~1 + restore --staged dos alheios + recommit.
- **E2e local:** precisa preview server :4321 no ar + `--config e2e/playwright.config.ts` (sem isso baseURL falta = "Cannot navigate to invalid URL").
## Sessao 2026-09-13 (fim de dia) - gate de receita tecnica + higiene do repo + caca de bugs SEO

- **feat(ci)** (`c3bee00`): gate de vazamento de receita tecnica em posts de projeto; aplicado em `7a3ac3f` (41 PT+EN dos posts TatuEngine) e `ce8f5a9` (legados: SHAs e numeros de benchmark, 32 hits).
- **Posts/releases:** `3f0ab03` (`capivara-a-porta-de-mao-unica`) e `46caca1` (`lifelog-tres-concertos-uma-causa`) PT+EN+ocultos-data; capa AI de `portfolio-a-fabrica-de-candidaturas` refeita pelo watchdog (`fc240ff`).
- **fix(seo+ocultos)** (`010cbea`): caca de bugs do dia - link 404, noindex, SEO base, sitemap, RSS por idioma; fixture `request` que faltava no caso do link interno (`dfa4422`).
- **test(rss)** (`857d8a3`): suites alinhadas a `/rss.xml` so PT e `/en/rss.xml` so EN.
- **Higiene** (`db71dd6`, `875180e`): 14 posts sem `icon` + 8 capas orfas removidas; 68 blobs renormalizados CRLF->LF com `.gitattributes`.
- **i18n/conteudo** (`4247575` PR #46, `b5ece77`): troca de idioma nos previews ocultos mantem o slug; reparo do JSX dos blocos Terminal.
- **fix(ci)** (PR #49, `2000470`, merge `4045992`): symlink `node_modules` fora do indice + guard no `.gitignore` (padrao SEM barra - com barra nao pega) + renormalize de EOL.
- **23h, branch `fix/hunt-seo-pwa` (NAO mergeada na main):** `d8a8da3` hreflang so para par existente + icones PWA que davam 404 (`.gitignore *.png` global bloqueava o commit - excecao `!public/icons/*.png`); `9ba24e0` guardiao `scripts/check-alternates.py` no CI pos-build.
- **Pendencias registradas:** main local esta 11 commits atras de `origin/main`; working tree com 38 entradas de outra sessao (artefatos `.loop-*`, posts MDX ainda nao versionados, specs e2e, snapshots VRT) - nada tocado daqui. `docs/CHANGELOG.md` untracked (duplicata) segue sem decisao.
- 26 commits no dia - push origin OK - HEAD origin/main: `4045992` (antes do doc).

## Sessao 2026-09-15 (noite) — resgate da tree suja: PostCard a11y + pills yurumi + 3 posts orfaos

- **Diagnostico:** working tree tinha trabalho de outra sessao (13/09 08:41) nunca commitado, e o main local estava 12 commits atras. Diff de `playwright.config.ts` (timeout 60s) e AGENTS/CHANGELOG ja existiam na origem em outra forma — descartados; `PostCard.astro` e `lifelog.spec.ts` eram unicos — reaplicados via patch salvo em `profiles/portifolio/state/lifelog-dirty-20260915.patch`.
- **fix(a11y):** chips de tag movidos para FORA do `<a>` do card — âncora aninhada e HTML invalido; o parser fecha o `<a>` antes dos chips e os links perdem o nome acessivel. Prova pos-build: parser HTML nos dist/ = 0 âncoras aninhadas (o regex ingenuo dá falso positivo).
- **fix(e2e):** spec de pills sincronizada com o 11º projeto (yurumi) — fecha a entrada do ratchet `known-failures.json` (8 -> 7). Gate pilis: 10 passed.
- **posts orfaos versionados (hidden, PT+EN):** `descobertas-as-tres-respostas-do-monitor`, `lifelog-o-ciclo-do-nao` (EN renomeado do nao-padrao `en-lifelog-o-ciclo-do-nao`), `portfolio-a-fabrica-de-candidaturas` (EN com sufixo `-en`, casamento lang-sync e por date+project — OK). Capas recuperadas do historico: `descobertas` do `1df0e24`, `fabrica` do `fc240ff` (a higiene `db71dd6` apagou as capas mas os mdx ficaram no disco huercos); `ciclo-do-nao` era untracked mesmo.
- `api/ocultos-data.mjs` regenerado pelo build com os 3 pares hidden — entra junto (mesmo commit, padrao release atomic).
- **Validacao:** build 1321 paginas; sync perfeito; check-tags 0 erros; capas validas; alternates 3960/0; vitest 89/89; E2E full no padrao CI (grep-invert do ratchet): **420 passed**.
- **Pitfall:** `git checkout -- <dir>` largo reaplicado depois do `git apply` levou junto os arquivos bons — reaplicar patch SEMPRE seletivo por arquivo (`--include`).

## Sessao 2026-09-22 (fim de dia) - Fim de dia automático

## Sessao 2026-09-28 (fim de dia) - 2 capas AI do watchdog + tree alheia intacta

- `e52e755` fix: capa AI de nova-historia-seguranca-2026-09-28 (watchdog, 79838 bytes webp).
- `03a8073` fix: capa AI de nova-historia-portfolio-2026-09-28 (watchdog).
- Working tree de outra sessao, nao tocada daqui: M api/ocultos-data.mjs + ~34 untracked (artefatos .loop-*, posts MDX PT+EN ainda nao versionados, docs/CHANGELOG.md untracked/duplicata sem decisao, capas public/covers, scripts/.dryrun-atomic.mjs).
- Rotina fim-de-dia: entrada no CHANGELOG + esta secao; commit cirurgico so dos 2 docs.

## Sessao 2026-10-02 (fim de dia) - 2 fixes de View Transitions em branch de feature; main 8 atras do origin (push nao entrega)

- Dois commits de hoje, ambos em branches de feature — NENHUM na `main` (HEAD `eb3bdb4`, 29/09):
- - `61fa7c8` fix(vt): remove o opt-in cross-document na main — o primeiro clique abria o post (`fix/vt-double-click-main`, ja no origin).
- - `b4c66f8` fix(css): remove o opt-in cross-document de View Transitions (`fix/remove-vt-nav-optin`, local).
- **`main` esta 8 commits atras do `origin/main`** → `git push origin main` RECUSADO (non-fast-forward). O commit de docs desta rodada fica local; integrar a `main` e publicar NAO foi feito nesta rodada.
- **Cuidado (deploy):** `.github/workflows/deploy.yml` dispara em `push` na `main` — publicar a main vira deploy de producao; por isso nada foi mergeado/pushado aqui.
- Working tree de outra sessao, nao tocada aqui: 301 arquivos em `src/content/` com ruido de CRLF-vs-LF (o proprio git avisa `CRLF will be replaced by LF`) + `api/ocultos-data.mjs` modificados, mais ~20 untracked (`.loop-*`, prompts do Roger). Nada disso foi addado.
- Rotina fim-de-dia: entrada no CHANGELOG + esta secao; commit cirurgico so dos 2 docs.

## Sessão 2026-10-16 (fim de dia)
- 3 commits: feat: nova história do Dogwalk – resolução CI spiral e Stripe Connect; fix(lifelog): versiona capa(s) gerada(s) fora do git (auto-heal do push); content(lifelog): remove posts recusados do /ocultos

## Sessão 2026-10-16 (fim de dia)
- 3 commits: feat: nova história do Dogwalk – resolução CI spiral e Stripe Connect; fix(lifelog): versiona capa(s) gerada(s) fora do git (auto-heal do push); content(lifelog): remove posts recusados do /ocultos

## Sessão 2026-10-18 (madrugada) — pipeline entregava 1-2 de 3 slots/dia: causa raiz + fix

Contexto: a sessão de 17/10 fechou aguardando o CI do main após o merge da PR #84
(baseline de VRT) — **verde** (`54e2e567b`: LifeLog CI/CD + Security + IndexNow
success, 18/10 04:24-04:38Z).

Achado medido (posts PT por `date:`): 13/10=1, 15/10=2, 16/10=1, 17/10=2 — o
pipeline de 3 posts/dia entregava menos e nada alertava.

Causa 1 (artefato): os jobs A/B/C/Refazer rodavam `9router-rotation` +
`custom:9router`; nos logs o padrão é loop de tool byte-idêntico
("kept running terminal 5 times without making progress"), `RuntimeError: Model
generated invalid tool call: process_manage`, path inventado
(`/home/samuel/scripts/lifelog-post-gen.py`) e `git log` fora do repo.
Fix: `--model deepseek-v4.1-flash --provider opencode-go` nos 4 jobs + bloco
ANTI-LOOP no prompt (não repetir comando, `git -C <repo>`, paths dos scripts,
proibição de `process_manage`).

Causa 2 (watchdog com falso verde): `~/.hermes/scripts/lifelog-verify-post-dia.py`
aceitava `>=1` post/dia e contava qualquer `.mdx` commitado — incluindo as
liberações (`release(post): …`), que sempre existem.
Fix: exige 3 slots, conta só arquivos **adicionados** (`--diff-filter=A`) no
intervalo fechado (`--since` + `--until`) e informa quantos saíram + status de
cada slot. Backup `.bak-20261018`.

Validação real (test-loop): `hermes cron run 306d9f687e49` gerou
`seguranca-o-alarme-apontou-para-o-vizinho` — commit `ef4f79b` (4 arquivos: PT+EN
81 linhas cada + capa AI 21924 B + ocultos-data), push `54e2e56..ef4f79b`, post
404 no ar (hidden, esperado), capa 200, 0 refs na home/RSS, CI verde.
Guard rodado no dia: "PARCIAL 1/3" (o slot C foi rodado manualmente) — alerta
honesto em vez de silêncio.

Plano: `~/.hermes/plans/2026-10-18-lifelog-pipeline-slots-falhando.md`.
