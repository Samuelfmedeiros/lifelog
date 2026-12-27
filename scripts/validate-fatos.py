#!/usr/bin/env python3
"""GATE DE FATOS — barra post que cita commit/script/arquivo inexistente.

Criado 13/11/2026. Motivo medido: o post
`pipeline-de-geracao-de-posts-revisao-2026-11-07.mdx` foi escrito com dados
INVENTADOS e passou por todos os gates existentes:

  - commits citados no <Terminal>: a1b2c3d, 4e5f6a7, b8c9d0e -> nenhum existe no repo
  - scripts citados: verify-post-size.sh, check-frontmatter.py -> nao existem
  - src/components/PostQuality.test.ts -> nao existe
  - tabela de metricas inventada (40% -> 0% de rejeicao, 5/10 -> 8/10 "qualidade subjetiva")
  - o proprio post dizia "642 palavras" e tinha 543

Nenhum gate olhava isso: validate-covers so olha capa, check-tags so vocabulario,
check-post-content so estrutura. Post fabricado subia igual a post real.

O que este gate faz:
  1. Extrai SHAs de commit (7-40 hex) do texto e do bloco <Terminal> e exige que
     cada um exista em `git cat-file -e`.
  2. Extrai caminhos de arquivo citados (scripts/*, src/*, api/*, public/*) e exige
     que existam no disco.
  3. Falha o build (exit 1) listando cada fabricacao encontrada.

Isso nao julga a prosa: julga fato verificavel. Numero e path podem ser checados;
opiniao nao. Se um dado nao pode ser verificado pela maquina, ele nao entra como
se fosse fato.

Uso:
    python3 scripts/validate-fatos.py                    # todos os posts
    python3 scripts/validate-fatos.py <slug>             # um post
    python3 scripts/validate-fatos.py --changed          # so o que mudou (git diff)
"""
from __future__ import annotations

import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "src" / "content" / "posts"

# Posts do LifeLog citam trabalho de OUTROS projetos do ecossistema (dogwalk,
# capivara, arachne, portifolio...). Medido 13/11: 563 "fabricacoes" apontadas
# em 251 posts eram majoritariamente commits/paths legitimos de outros repos.
# Checar so o repo do LifeLog transforma referencia cruzada em falso positivo e
# o gate vira ruido que ninguem pode ligar no build.
ECOSSISTEMA = Path.home() / "projetos" / "projetos"

# SHA de commit: 7 a 40 hex. Evita casar com hashes de md5/sha de arquivo
# (32/64 hex) e com anos (4 digitos), mas 7-8 hex e ambiguo por natureza —
# por isso a checagem e sempre contra o repo real, nunca por formato.
SHA_RE = re.compile(r"\b[0-9a-f]{7,40}\b")

# SHA de action do GitHub (`uses: actions/checkout@<sha>`): fixado por versao,
# NAO existe como objeto no repo local. Medido 13/11: 11bd719... (checkout v4.2.2)
# virava "commit fabricado" e derrubava o gate num post correto.
ACTION_SHA_RE = re.compile(r"(?:uses:\s*[\w\-./]+|@)[0-9a-f]{40}\b")

# Caminho de arquivo citado: precisa ter uma barra e extensao conhecida.
PATH_RE = re.compile(
    r"\b(?:scripts|src|api|public|e2e)/[A-Za-z0-9_./\-]+\.(?:py|mjs|js|ts|tsx|astro|sh|mdx|json|webp)\b"
)

# Prefixos de app dentro de monorepos (medido 21/12: `ui/` no Arachne e
# `frontend/` no Capivara). path_exists tenta o caminho citado com e sem
# esses prefixos antes de acusar arquivo inexistente.
SUBDIR_PREFIXES = ("ui", "frontend")

# Falso positivo conhecido: hex longo dentro de bloco de codigo que nao e commit.
IGNORE_SHA = {
    # UUIDs, cores, e trechos de exemplo de documentacao
    "0000000", "ffffff",
}

# SHA PLACEHOLDER — escrito a mao para preencher espaco, nao e commit de verdade.
# Medido 13/11: `a1b2c3d4` apareceu em 5 posts do acervo como "(hash `a1b2c3d4`)"
# em migracao Alembic que nunca teve esse commit. `a1b2c3d4` e o 12345678 do
# hex: sequencia obvia de proposito. Nao adianta checar no git — ele NUNCA vai
# existir, e o guard tem que dizer isso na cara em vez de "nao encontrado".
PLACEHOLDER_SHA = {
    "a1b2c3d4", "a1b2c3d", "1234567", "12345678", "1234567890abcdef",
    "deadbeef", "deadbee", "cafebabe", "cafebab", "0badc0de", "badc0de",
    "abcdef1", "abcdef12", "fedcba9", "8badf00d", "b16b00b5", "defaced",
    "f00dbabe", "f00dface", "facade0", "decafba", "abad1dea",
}


def is_git_repo() -> bool:
    return (ROOT / ".git").exists()


def _repos() -> list[Path]:
    """Todos os repos git do ecossistema + o proprio LifeLog.

    21/12/2026: so `~/projetos/projetos/*` nao cobre os checkouts ATIVOS (o
    Arachne em `~/projetos/Arachne-src`, worktrees `~/projetos/*-wt`, Yurumi
    em `~/repos/yurumi-agent-memory`). Resultado medido: post real do Arachne
    com commits 7d1868f0/d6f30fb4 (existem em Arachne-src) era acusado de
    FABRICADO e o build bloqueava post verdadeiro. Inclui tambem `~/projetos/*`
    e `~/repos/*`, com dedupe por realpath.
    """
    raizes = [ECOSSISTEMA, Path.home() / "projetos", Path.home() / "repos"]
    vistos = {ROOT.resolve()}
    repos = [ROOT]
    # O repo de scripts do ecossistema (`~/.hermes/scripts`) guarda os guards
    # citados pelos posts de `seguranca` (medido 21/12: commit 739fe95a, do
    # runner-mem guard, existe la e nao em repo nenhum de projetos/).
    extras = [Path.home() / ".hermes" / "scripts"]
    for base in raizes + extras:
        if not base.is_dir():
            continue
        alvos = sorted(base.iterdir()) if base not in extras else [base]
        for d in alvos:
            if not (d / ".git").exists():
                continue
            r = d.resolve()
            if r in vistos:
                continue
            vistos.add(r)
            repos.append(d)
    return repos


_REPO_LIST: list[Path] | None = None


def repos() -> list[Path]:
    global _REPO_LIST
    if _REPO_LIST is None:
        _REPO_LIST = _repos()
    return _REPO_LIST


def sha_exists(sha: str) -> bool:
    """SHA existe em QUALQUER repo do ecossistema.

    Referencia cruzada e legitima: um post do LifeLog sobre o dogwalk cita
    commit do dogwalk. O que caracteriza fabricacao e o SHA nao existir em
    repo nenhum.
    """
    return bool(sha_repos(sha))


# Posse do commit citado (21/12/2026, medido 19-20/12): um post com
# `project: tatuengine` citou `5589826d` como commit da TatuEngine, mas esse
# SHA e um commit do PROPRIO LifeLog (04/12, adicionou um post anterior).
# O gate antigo so perguntava "existe em algum repo do ecossistema?" e aprovou
# — o post foi liberado em producao. A pergunta certa para projeto concreto e:
# o commit tem que existir no repo do projeto, nao apenas no repo do blog.
PROJETOS_COM_REPO = {"arachne", "capivara", "dogwalk", "portfolio", "tatuengine", "yurumi"}


def project_of(raw: str) -> str:
    m = re.search(r"^project:\s*['\"]?([A-Za-z0-9_-]+)", raw, re.M)
    return m.group(1) if m else ""


def _git_common_dir(repo: Path) -> str | None:
    """Caminho do git dir comum (worktrees compartilham o mesmo repo)."""
    r = subprocess.run(
        ["git", "-C", str(repo), "rev-parse", "--path-format=absolute", "--git-common-dir"],
        capture_output=True, text=True,
    )
    return r.stdout.strip() if r.returncode == 0 and r.stdout.strip() else None


def _eh_repo_do_lifelog(repo: Path) -> bool:
    """True se o repo e o proprio LifeLog (ou worktree dele)."""
    a, b = _git_common_dir(repo), _git_common_dir(ROOT)
    return a is not None and a == b


_SHA_OWNERS: dict[str, list[Path]] = {}


def _preencher_owners(shas) -> None:
    """Preenche _SHA_OWNERS para todos os SHAs de uma vez.

    Um `git cat-file --batch-check` por repo (98 repos hoje) em vez de um
    subprocess por (sha x repo): varredura completa do acervo ficava >4min e
    estourava timeout (medido 21/12). Saida e uma linha por entrada, na ordem:
    `<sha-resolvido> <tipo> <tam>` quando existe, `<entrada> missing` quando nao.
    """
    faltam = [s for s in dict.fromkeys(shas) if s not in _SHA_OWNERS]
    if not faltam:
        return
    for s in faltam:
        _SHA_OWNERS[s] = []
    entrada = "\n".join(faltam) + "\n"
    def _consulta(repo):
        try:
            r = subprocess.run(
                ["git", "-C", str(repo), "cat-file", "--batch-check"],
                input=entrada, capture_output=True, text=True,
            )
        except OSError:
            return repo, None
        if r.returncode != 0:
            return repo, None
        linhas = [l for l in r.stdout.splitlines() if l.strip()]
        return repo, linhas if len(linhas) == len(faltam) else None

    # 99 repos em /mnt: serial levava minutos; 4 workers mantem o host folgado.
    with ThreadPoolExecutor(max_workers=4) as ex:
        resultados = list(ex.map(_consulta, repos()))
    for repo, linhas in resultados:
        if linhas is None:
            for s in faltam:
                if not _SHA_OWNERS[s]:
                    p = subprocess.run(
                        ["git", "-C", str(repo), "cat-file", "-e", s],
                        capture_output=True,
                    )
                    if p.returncode == 0:
                        _SHA_OWNERS[s].append(repo)
            continue
        for s, linha in zip(faltam, linhas):
            if not linha.endswith(" missing"):
                _SHA_OWNERS[s].append(repo)


def sha_repos(sha: str) -> list[Path]:
    """Repos do ecossistema onde o SHA existe (cache por execucao)."""
    if sha not in _SHA_OWNERS:
        _preencher_owners([sha])
    return _SHA_OWNERS.get(sha, [])


# SHA de commit so com digitos (`5589826`, 7-40 digitos): o filtro "precisa ter
# a-f" acima os descartava — medido 19-20/12/2026: post fabricado citava
# "o commit `5589826`" (na verdade um commit do proprio lifelog) e passava.
# Numero solto (ano, segundos, PID) confunde, entao so vira candidato com pista
# de commit na mesma linha ("commit ... NNN") — 3 acertos reais no acervo, 0
# falso positivo (31536000 de max-age fica de fora).
DIGIT_COMMIT_RE = re.compile(
    r"\b(?:commit|commits|commitou|hash)\b[^\n]{0,40}?\b(\d{7,40})\b", re.IGNORECASE
)
# Hex de 41+ digitos nao e SHA de commit valido (sha1=40, sha256=64): medido
# 20/12/2026 num post fabricado (`5589826a8e1f...9`, 65 hex) que o SHA_RE 7-40
# deixava passar. Zero ocorrencia no acervo real; 64 (sha256 de arquivo) fica
# de fora porque e checksum legitimo citado em post.
LONG_HEX_RE = re.compile(r"\b[0-9a-f]{41,}\b")


# Frases que DESCREVEM explicitamente dados inventados como exemplo de
# fabricacao nao citam esses dados como fato (medido 22/12: post sobre a origem
# do validate-fatos lista `a1b2c3d`, `4e5f6a7`, `verify-post-size.sh` e
# `src/components/PostQuality.test.ts` como "dados inventados / nao existem").
CONTEXTO_EXEMPLO_RE = re.compile(
    r"inventad|invented|fabricad|fictici|made up|"
    r"nao existe|não existe|do not exist|does not exist|inexistente|"
    r"fora do acervo|outside the archive|placeholder|filler|example hash",
    re.IGNORECASE,
)
FRONTEIRA_FRASE_RE = re.compile(r"\n+|(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9])")


def _mascara_exemplos(text: str) -> str:
    """Apaga (com espacos, preservando offsets) frases que rotulam dados como inventados."""
    out = list(text)
    inicio = 0
    for m in FRONTEIRA_FRASE_RE.finditer(text):
        fim = m.start()
        if CONTEXTO_EXEMPLO_RE.search(text[inicio:fim]):
            for i in range(inicio, fim):
                if out[i] != "\n":
                    out[i] = " "
        inicio = m.end()
    if CONTEXTO_EXEMPLO_RE.search(text[inicio:]):
        for i in range(inicio, len(text)):
            if out[i] != "\n":
                out[i] = " "
    return "".join(out)


def shas_in(text: str) -> set[str]:
    text = _mascara_exemplos(text)
    found = _shas_letras(text)
    for m in DIGIT_COMMIT_RE.finditer(text):
        found.add(m.group(1))
    for m in LONG_HEX_RE.finditer(text):
        if len(m.group(0)) == 64:
            continue
        found.add(m.group(0))
    return found


def _shas_letras(text: str) -> set[str]:
    """SHAs 7-40 hex COM ao menos uma letra a-f (comportamento historico)."""
    # SHA pinado de action do GitHub nao e commit do repo: sai da conta antes
    # de qualquer outra checagem.
    text = ACTION_SHA_RE.sub(" ", text)
    # 17/11/2026: path de capa carrega hash de conteudo no nome
    # (`/covers/slug-960d5443.webp`) e o SHA_RE de 7-8 hex casava com ele,
    # reprovando post correto como "commit fabricado". Path de asset nunca
    # e commit: sai da conta aqui.
    text = re.sub(r"covers/[^\s\"\)'<>]+", " ", text)
    found = set()
    for m in SHA_RE.finditer(text):
        s = m.group(0)
        if s in IGNORE_SHA:
            continue
        # Só interessa o que parece SHA de commit: precisa ter ao menos uma
        # letra entre a-f (senão é número, data, versão ou contagem).
        if not re.search(r"[a-f]", s):
            continue
        # Cor CSS hex com alfa (`#f5a62322`) e hex de 8 digitos precedido de #.
        # Medido 13/11: `1px solid #f5a62322` virava "commit fabricado" e
        # reprovava um post correto sobre ajuste de bordas.
        start = m.start()
        if start > 0 and text[start - 1] == "#":
            continue
        # URL path nao e commit (`https://host/qr/73ecdc927b21/`): token
        # entre duas barras e identificador de recurso, nao hash git.
        if start > 0 and m.end() < len(text) and text[start - 1] == "/" and text[m.end()] == "/":
            continue
        # id de cron/job do Hermes (`cron c31da231c70f`) tem cara de SHA curto.
        if re.search(r"(?:cron|job)[^\n]{0,14}$", text[:start], re.IGNORECASE):
            continue
        found.add(s)
    return found


def paths_in(text: str) -> set[str]:
    return {m.group(0) for m in PATH_RE.finditer(_mascara_exemplos(text))}


_PATH_CACHE: dict[tuple[str, str], bool] = {}


def _path_in_repo(repo: Path, cand: str) -> bool:
    chave = (str(repo.resolve()), cand)
    if chave in _PATH_CACHE:
        return _PATH_CACHE[chave]
    ok = (repo / cand).exists()
    if not ok:
        # existiu no historico? git log -- <path> responde mesmo se foi apagado
        r = subprocess.run(
            ["git", "-C", str(repo), "log", "--all", "--oneline", "-1", "--", cand],
            capture_output=True,
        )
        ok = r.returncode == 0 and bool(r.stdout.strip())
    _PATH_CACHE[chave] = ok
    return ok


def path_exists(rel: str) -> bool:
    """Path existe AGORA em algum repo, ou existiu em algum momento.

    Removido != inventado. Medido 13/11: `api/tests/test_mcp_iserror.py` e
    `api/tests/e2e/test_mcp_protocol_e2e.py` foram apagados do Arachne DEPOIS de
    o post ser escrito — o post era verdadeiro quando nasceu. Reprovar isso
    pune o autor por descrever trabalho real.
    """
    pares = []
    vistos = set()
    for repo in repos():
        # Monorepos: o caminho citado no post e relativo ao app, nao a raiz
        # do repo (medido 21/12: Arachne em `ui/`, Capivara em `frontend/`).
        cands = [rel] + [f"{prefixo}/{rel}" for prefixo in SUBDIR_PREFIXES]
        # `~/.hermes/scripts` e o repo de scripts do ecossistema: um post que
        # cita `scripts/lifelog-push.sh` fala do arquivo na raiz desse repo
        # (medido 21/12: post 07/12 era acusado de arquivo inexistente).
        if repo.name == "scripts" and rel.startswith("scripts/"):
            cands.append(rel[len("scripts/"):])
        for cand in cands:
            chave = (str(repo.resolve()), cand)
            if _PATH_CACHE.get(chave) is True:
                return True
            if chave not in vistos:
                vistos.add(chave)
                pares.append((repo, cand))
    with ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(_path_in_repo, r, c) for r, c in pares]
        for f in as_completed(futs):
            if f.result():
                for g in futs:
                    g.cancel()
                return True
    return False


# Data do purge anti-exposicao do historico do LifeLog (25/08/2026, decisao do
# Samuel): o historico foi reescrito via git plumbing para remover portas,
# scripts e topologia dos posts. Qualquer SHA anterior a essa data citado num
# post do PROPRIO LifeLog aponta para um commit que existiu e foi apagado por
# design — nao e fabricacao. Ver MEMORY: "LifeLog ANTI-EXPOSICAO (25/08)".
PURGE_CUTOFF = "2026-08-26"


def is_predates_purge(post_path: Path) -> bool:
    """O post foi escrito ANTES do purge do historico do LifeLog?

    O purge (25/08/2026) reescreveu o historico para tirar portas e topologia.
    Um SHA citado num post anterior a isso pode apontar para commit que
    existiu e foi apagado — irresolvivel hoje, mas verdadeiro quando o post
    nasceu.

    Critério é a DATA DO POST, nao a data do commit: SHA de 7 hex nao carrega
    data e adivinhar a idade dele produziria falso negativo (deixaria SHA
    inventado passar). Post novo (posterior ao corte) NAO ganha essa tolerancia
    — e exatamente o caso que o guard existe para pegar.
    """
    try:
        raw = post_path.read_text(encoding="utf-8", errors="replace")[:2000]
    except OSError:
        return False
    m = re.search(r"^date:\s*['\"]?(\d{4}-\d{2}-\d{2})", raw, re.M)
    if not m:
        return False
    return m.group(1) < PURGE_CUTOFF


def audit_post(path: Path) -> list[str]:
    raw = path.read_text(encoding="utf-8", errors="replace")
    problems: list[str] = []
    # Post anterior ao purge do historico (25/08/2026) pode citar SHA que
    # existiu e foi apagado por design. Post novo NAO ganha essa tolerancia.
    tolera_sha_antigo = is_predates_purge(path)
    proj = project_of(raw)
    exige_dono = proj in PROJETOS_COM_REPO

    for sha in sorted(shas_in(raw)):
        if sha in PLACEHOLDER_SHA:
            # Mensagem distinta: nao e "nao achei no git", e "isso e filler".
            problems.append(f"SHA placeholder (nao e commit real): {sha}")
            continue
        owners = sha_repos(sha)
        if not owners:
            if tolera_sha_antigo:
                continue
            problems.append(f"commit citado nao existe no repo: {sha}")
            continue
        # Commit que so existe no proprio repo do blog nao e fato de outro
        # projeto (medido 19-20/12: post tatuengine citou 5589826d, commit do
        # LifeLog que adicionou um post).
        if exige_dono and all(_eh_repo_do_lifelog(r) for r in owners):
            problems.append(
                f"commit citado so existe no proprio lifelog (projeto do post: {proj}): {sha}"
            )
            continue

    for rel in sorted(paths_in(raw)):
        if not path_exists(rel):
            problems.append(f"arquivo citado nao existe: {rel}")

    return problems


def changed_posts() -> list[Path]:
    r = subprocess.run(
        ["git", "-C", str(ROOT), "diff", "--name-only", "HEAD", "--", "src/content/posts"],
        capture_output=True,
        text=True,
    )
    out = []
    for line in r.stdout.splitlines():
        p = ROOT / line.strip()
        if p.suffix == ".mdx" and p.exists():
            out.append(p)
    return out


def head_added_posts(rev: str = "HEAD") -> list[Path]:
    """Posts ADICIONADOS no commit HEAD (o build do pipeline roda depois do
    commit; `git diff HEAD` fica vazio e o gate nao via o post novo).

    Medido 20/12/2026: `arachne-precos-anuais-planos-api` (commits 7d1868f0 e
    d6f30fb4 inexistentes, arquivo de teste inexistente) foi commitado e
    passou no build porque o diff contra HEAD era vazio. `--diff-filter=A`
    pega so arquivo NOVO (nao revalida acervo antigo tocado por release).
    """
    r = subprocess.run(
        ["git", "-C", str(ROOT), "show", "--pretty=format:", "--name-only",
         "--diff-filter=A", rev, "--", "src/content/posts"],
        capture_output=True,
        text=True,
    )
    out = []
    for line in r.stdout.splitlines():
        p = ROOT / line.strip()
        if line.strip().endswith(".mdx") and p.exists():
            out.append(p)
    return out


def novos_posts() -> list[Path]:
    vistos: list[Path] = []
    for p in changed_posts() + head_added_posts():
        rp = p.resolve()
        if rp not in [x.resolve() for x in vistos]:
            vistos.append(p)
    return vistos


def main() -> int:
    args = sys.argv[1:]

    if "--help" in args:
        print("usage: python3 scripts/validate-fatos.py [options] [slug]")
        print("  --changed        Check only posts that changed since HEAD")
        print("  --novos          Check only new posts (against main branch)")
        print("  slug             Check a specific post by slug (part of filename)")
        print("  (no args)        Check all posts")
        return 0

    if "--changed" in args:
        targets = changed_posts()
        if not targets:
            print("[fatos] nada mudou em src/content/posts — ok")
            return 0
    elif "--novos" in args:
        # Posts NOVOS contra a main (usado no CI/build): o acervo historico tem
        # referencia legitima a arquivo que existiu e foi removido, e a commit de
        # repo que nao esta no checkout do runner. Reprovar o acervo inteiro num
        # host sem os 47 repos = gate desligado na pratica. Post novo e o que
        # pode ser fabricado hoje.
        targets = novos_posts()
        if not targets:
            print("[fatos] nenhum post novo — ok")
            return 0
    elif args and not args[0].startswith("-"):
        slug = args[0]
        cands = [p for p in POSTS.rglob("*.mdx") if p.stem == slug or slug in str(p)]
        if not cands:
            print(f"[fatos] post nao encontrado: {slug}")
            return 1
        targets = cands
    else:
        targets = sorted(POSTS.rglob("*.mdx"))

    if not is_git_repo():
        print(f"[fatos] AVISO: {ROOT} nao e repo git — pulando checagem de commit")
        return 0

    # Posse de todos os SHAs em lote: 1 subprocess por repo (o metodo por sha
    # x repo levava >4min numa varredura do acervo).
    # SHAs de placeholder (exemplo/filler) ja sao conhecidos como falsos,
    # nao precisam de checagem. Filtra-os para evitar scan lento.
    _preencher_owners(sorted({
        s for p in targets
        for s in shas_in(p.read_text(encoding="utf-8", errors="replace"))
        if s not in PLACEHOLDER_SHA
    }))

    total_problems = 0
    for p in targets:
        probs = audit_post(p)
        if probs:
            rel = p.relative_to(ROOT)
            for prob in probs:
                print(f"[fatos] FABRICADO em {rel}: {prob}")
            total_problems += len(probs)

    if total_problems:
        print(f"[fatos] {total_problems} dado(s) fabricado(s) — build BLOQUEADO")
        return 1

    print(f"[fatos] {len(targets)} post(s) verificados — nenhum dado fabricado")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
