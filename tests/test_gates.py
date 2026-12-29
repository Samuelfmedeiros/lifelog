#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Guardiões Python do LifeLog — testes reais, sem rede e sem PIL.

Nasce do gap da rodada de 05/12/2026: a camada Python media 0 testes no runner
("pytest 0/40 — TIMEOUT apos 600s") e, mesmo collections a rodar, so cobria
CAPA (cover_gate/cover_brief). Os tres guardioes que o build e o CI usam de
verdade — check-tags.py (vocabulario), check-lang-sync.py (par PT/EN) e
check-post-content.py (receita de operacao no artigo público) — nao tinham
UM teste. Uma regressao neles so apareceria em producao, no post liberado.

Roda com: python3 -m pytest -q          (testpaths=scripts, ver pytest.ini)
         python3 -m unittest discover -s scripts -p "test_*.py"

Escopo: importa os modulos por caminho (nome com hifen nao eh importavel),
aponta as constantes de diretorio para uma arvore temporaria e afirma o
comportamento REAL. Nada de mock de logica: so o filesystem ehTroca.
"""
import importlib.util
import os
import sys
from pathlib import Path

import pytest

# 28/12/2026 (#5023): o arquivo mudou de scripts/ para tests/ para sair do
# bandit-opengrep do CI (exclude */tests/*) sem whitelist nem #nosec. Como o
# loader carrega os guardioes de scripts/<name>.py, SCRIPTS/ROOT deixam de ser
# derivados do diretorio do teste e passam a ser calculados a partir da raiz.
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS = os.path.join(ROOT, "scripts")
if SCRIPTS not in sys.path:
    sys.path.insert(0, SCRIPTS)


def load(name):
    """Importa scripts/<name>.py por caminho (nome com hifen nao eh importavel).

    05/12/2026: os guards foram renomeados de underscore para hifen
    (check_tags -> check-tags, mesmo padrao dos scripts .mjs). O loader
    continuava montando `<name>.py` e os 36 testes estouravam no setup com
    FileNotFoundError — o runner media "pytest 0/40" e reprovava a camada
    inteira sem rodar UM teste. Aceita os dois nomes e falha nomeada quando
    nenhum existe, para o proximo rename nao quebrar em silencio.
    """
    path = None
    for candidato in (name + ".py", name.replace("_", "-") + ".py"):
        p = os.path.join(SCRIPTS, candidato)
        if os.path.exists(p):
            path = p
            break
    if path is None:
        raise FileNotFoundError(
            "modulo de guarda nao encontrado em %s: %s(.py|-%s.py)" % (SCRIPTS, name, name)
        )
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise ImportError("spec nao carregavel para %s (%s)" % (name, path))
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


def write_post(path, *, project="lifelog", tags=("lifelog", "covers"), body="",
               hidden=None, eol="\n", title="Um titulo qualquer", date="2026-12-05"):
    """Escreve um .mdx com frontmatter fechado — o formato que os guards leem."""
    fm = [
        "---",
        "title: '%s'" % title,
        "project: %s" % project,
        "date: %s" % date,
        "tags: [%s]" % ", ".join(tags),
    ]
    if hidden is not None:
        fm.append("hidden: %s" % ("true" if hidden else "false"))
    fm.append("---")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(eol.join(fm) + eol + body, encoding="utf-8", newline="")
    return path


def run_guard(mod, *flags):
    """Roda mod.main() com argv controlado — os guards leem sys.argv via argparse."""
    argv = sys.argv
    try:
        sys.argv = [mod.__name__ + ".py", *flags]
        return mod.main()
    finally:
        sys.argv = argv


# ---------------------------------------------------------------------------
# check-tags.py — vocabulario canonico (Opcao C)
# ---------------------------------------------------------------------------

# Path, nao str: check-tags.py migrou para pathlib e chama VOCAB_TS.read_text().
# Injetar str aqui quebrava 10 testes com AttributeError 'str' has no read_text.
VOCAB_TS = Path(ROOT) / "src" / "lib" / "tag-vocab.ts"


@pytest.fixture
def tags_env(tmp_path, monkeypatch):
    ct = load("check_tags")
    pt = tmp_path / "posts"
    en = pt / "en"
    pt.mkdir(parents=True)
    en.mkdir()
    # vocab REAL do repo: o teste quebra se o vocabulario mudar de forma
    monkeypatch.setattr(ct, "ROOT", tmp_path)
    monkeypatch.setattr(ct, "POSTS_PT", pt)
    monkeypatch.setattr(ct, "POSTS_EN", en)
    monkeypatch.setattr(ct, "VOCAB_TS", VOCAB_TS)
    return ct, pt, en


def run_tags(ct, capsys, *flags):
    rc = run_guard(ct, *flags)
    return rc, capsys.readouterr().out


class TestNormCanonical:
    def setup_method(self):
        self.ct = load("check_tags")

    def test_norm_tira_acento_e_unifica_separador(self):
        assert self.ct.norm("  Segurança ") == "seguranca"
        assert self.ct.norm("Wave_Field") == "wave-field"
        assert self.ct.norm("campo  de   fase") == "campo-de-fase"
        assert self.ct.norm("--Falso--Positivo--") == "falso-positivo"

    def test_norm_nao_era_idempotente_em_dois_travessoes(self):
        # regressao documentada: "a--b" colapsa para "a-b" (2+ -> 1)
        assert self.ct.norm("a--b") == "a-b"
        assert self.ct.norm(self.ct.norm("a--b")) == self.ct.norm("a--b")

    def test_canonical_slug_conhecido_e_alias(self):
        slugs, aliases = self.ct.load_vocab()
        assert "lifelog" in slugs, "vocab real nao tem o projeto lifelog"
        assert self.ct.canonical("LIFELOG", slugs, aliases) == "lifelog"
        assert self.ct.canonical("Capa", slugs, aliases) == "covers"

    def test_canonical_desconhecido_devolve_none(self):
        slugs, aliases = self.ct.load_vocab()
        assert self.ct.canonical("tag-que-nao-existe-no-vocab", slugs, aliases) is None


class TestParsePost:
    def setup_method(self):
        self.ct = load("check_tags")

    def test_sem_frontmatter_devolve_none(self, tmp_path):
        p = tmp_path / "solto.mdx"
        p.write_text("# sem frontmatter\n", encoding="utf-8")
        assert self.ct.parse_post(p) is None

    def test_le_linha_tags_e_projeto(self, tmp_path):
        p = write_post(tmp_path / "ok.mdx", project="yurumi", tags=("yurumi", "covers"))
        parsed = self.ct.parse_post(p)
        assert parsed["tags"] == ["yurumi", "covers"]
        assert parsed["project"] == "yurumi"
        assert parsed["block_tags"] is False

    def test_tags_em_block_yaml_sao_detectadas(self, tmp_path):
        p = tmp_path / "block.mdx"
        p.write_text("---\r\nproject: lifelog\r\ntags:\r\n  - lifelog\r\n  - covers\r\n---\r\ncorpo\r\n",
                     encoding="utf-8", newline="")
        parsed = self.ct.parse_post(p)
        assert parsed["block_tags"] is True
        assert parsed["tags"] is None  # a linha tags: [...] nao existe

    def test_fm_replace_tags_preserva_crlf(self, tmp_path):
        # pitfall real da migracao Opcao C: reescrever a linha com \n puro
        # renormalizava o arquivo inteiro e inflava o diff.
        p = write_post(tmp_path / "crlf.mdx", eol="\r\n")
        post = self.ct.parse_post(p)
        new = self.ct.fm_replace_tags(post, ["covers", "lifelog"])
        assert "\r\n" in new, "reescrever a linha converteu o CRLF do arquivo"
        assert "tags: [covers, lifelog]\r" in new
        assert self.ct.parse_post(p)["raw"].count("\r\n") > 3

    def test_fm_append_tag_e_idempotente(self, tmp_path):
        p = write_post(tmp_path / "app.mdx")
        post = self.ct.parse_post(p)
        uma = self.ct.fm_append_tag(post, "security")
        duas = self.ct.fm_append_tag(self.ct.parse_post(p), "lifelog")
        assert "security" in uma
        assert duas == post["raw"], "tag ja presente nao pode duplicar"


class TestMainCheckTags:
    def test_par_pt_en_limpo_nao_errou(self, tags_env, capsys):
        ct, pt, en = tags_env
        write_post(pt / "post.mdx", tags=("lifelog", "covers"))
        write_post(en / "post.mdx", tags=("lifelog", "covers"))
        rc = run_guard(ct)
        out = capsys.readouterr().out
        assert rc == 0
        assert "0 erros" in out

    def test_tag_fora_do_vocab_bloqueia_no_strict(self, tags_env, capsys):
        ct, pt, en = tags_env
        write_post(pt / "post.mdx", tags=("lifelog", "tag-inventada-aqui"))
        write_post(en / "post.mdx", tags=("lifelog", "tag-inventada-aqui"))
        rc = run_guard(ct, "--strict")
        out = capsys.readouterr().out
        assert "E1" in out
        assert "tag-inventada-aqui" in out
        assert rc == 1

    def test_erro_sem_strict_nao_bloqueia(self, tags_env, capsys):
        # --strict eh opcional: sem ele o guard apenas reporta (rc 0)
        ct, pt, en = tags_env
        write_post(pt / "post.mdx", tags=("lifelog", "tag-inventada-aqui"))
        rc = run_guard(ct)
        out = capsys.readouterr().out
        assert "E1" in out
        assert rc == 0

    def test_alias_nao_canonizado_e_erro(self, tags_env, capsys):
        ct, pt, en = tags_env
        write_post(pt / "post.mdx", tags=("lifelog", "Capa"))
        rc = run_guard(ct, "--strict")
        out = capsys.readouterr().out
        assert "E6" in out
        assert "covers" in out
        assert rc == 1

    def test_tag_duplicada_e_erro(self, tags_env, capsys):
        ct, pt, en = tags_env
        write_post(pt / "post.mdx", tags=("lifelog", "lifelog", "covers"))
        rc = run_guard(ct, "--strict")
        out = capsys.readouterr().out
        assert "E5" in out
        assert rc == 1

    def test_projeto_sem_a_propria_tag_e_erro(self, tags_env, capsys):
        ct, pt, en = tags_env
        write_post(pt / "post.mdx", project="yurumi", tags=("covers",))
        rc = run_guard(ct, "--strict")
        out = capsys.readouterr().out
        assert "E2" in out
        assert "yurumi" in out
        assert rc == 1

    def test_pt_en_divergentes_e_erro(self, tags_env, capsys):
        ct, pt, en = tags_env
        write_post(pt / "post.mdx", tags=("lifelog", "covers"))
        write_post(en / "post.mdx", tags=("lifelog", "memory"))
        rc = run_guard(ct, "--strict")
        out = capsys.readouterr().out
        assert "E3" in out
        assert rc == 1

    def test_post_sem_contraparte_so_avisa(self, tags_env, capsys):
        ct, pt, en = tags_env
        write_post(pt / "post.mdx", tags=("lifelog", "covers"))
        rc = run_guard(ct, "--strict")
        out = capsys.readouterr().out
        assert "W2" in out
        assert "0 erros" in out
        assert rc == 0, "warning nao pode bloquear"

    def test_fix_canonicaliza_e_preserva_crlf(self, tags_env, capsys):
        ct, pt, en = tags_env
        p = write_post(pt / "post.mdx", tags=("Capa", "lifelog"), eol="\r\n")
        assert run_guard(ct, "--fix") == 0
        raw = p.read_text(encoding="utf-8", newline="")
        assert "\r\n" in raw, "--fix renormalizou o CRLF do arquivo"
        assert "tags: [covers, lifelog]" in raw
        # e o resultado passa limpo na rodada seguinte
        rc2 = run_guard(ct)
        out2 = capsys.readouterr().out
        assert rc2 == 0
        assert "0 erros" in out2

    def test_fix_anonima_alias_e_garante_tag_projeto(self, tags_env, capsys):
        # --fix deve canonicalizar alias (Capa -> covers) e garantir a tag do projeto
        ct, pt, en = tags_env
        write_post(pt / "post.mdx", tags=("Capa", "lifelog"), project="lifelog")
        write_post(en / "post.mdx", tags=("capa", "lifelog"), project="lifelog")
        rc = run_guard(ct, "--fix")
        out = capsys.readouterr().out
        assert rc == 0
        raw_pt = (pt / "post.mdx").read_text(encoding="utf-8", newline="")
        assert "tags: [covers, lifelog]" in raw_pt
        # passa limpo na rodada seguinte
        rc2 = run_guard(ct)
        out2 = capsys.readouterr().out
        assert rc2 == 0
        assert "0 erros" in out2

    def test_tags_multi_line_bloco_e_erro(self, tags_env, capsys, tmp_path):
        # E4: tags em bloco YAML multi-line
        ct, pt, en = tags_env
        p = pt / "post.mdx"
        p.write_text(
            "---\r\nproject: lifelog\r\ntags:\r\n  - lifelog\r\n  - covers\r\n---\r\ncorpo\r\n",
            encoding="utf-8", newline="",
        )
        rc = run_guard(ct, "--strict")
        out = capsys.readouterr().out
        assert rc == 1
        assert "E4" in out

    def test_w1_tag_unica_global_ruido(self, tags_env, capsys):
        # W1: tag valida do vocab que ocorre apenas 1 vez globalmente = ruido
        ct, pt, en = tags_env
        # so um post PT (sem par EN): cada tag conta 1 vez -> W1
        write_post(pt / "post.mdx", tags=("lifelog", "covers"))
        rc = run_guard(ct)
        out = capsys.readouterr().out
        assert rc == 0
        assert "W1" in out
        assert "covers" in out

    def test_skip_pula_arquivo_da_outra_sessao(self, tags_env, capsys):
        # --skip ignora arquivo em edicao por outra sessao
        ct, pt, en = tags_env
        write_post(pt / "post.mdx", tags=("lifelog", "tag-inventada-xyz"))
        write_post(en / "post.mdx", tags=("lifelog", "tag-inventada-xyz"))
        rc = run_guard(ct, "--strict", "--skip", "post")
        out = capsys.readouterr().out
        assert rc == 0, "--skip deve pular o arquivo e nao bloquear"


# ---------------------------------------------------------------------------
# check-lang-sync.py — par PT/EN
# ---------------------------------------------------------------------------

@pytest.fixture
def sync_env(tmp_path, monkeypatch):
    cls = load("check_lang_sync")
    posts = tmp_path / "posts"
    (posts / "en").mkdir(parents=True)
    monkeypatch.setattr(cls, "POSTS_DIR", posts)
    return cls, posts


class TestExtractFields:
    def setup_method(self):
        self.cls = load("check_lang_sync")

    def test_aspas_e_dois_pontos_no_titulo(self, tmp_path):
        p = write_post(tmp_path / "t.mdx", title="Hora: a que volta")
        f = self.cls.extract_fields(p)
        assert f["title"] == "Hora: a que volta"
        assert f["project"] == "lifelog"
        assert f["date"] == "2026-12-05"

    def test_arquivo_ilegivel_devolve_vazio(self, tmp_path):
        p = tmp_path / "quebrado.mdx"
        p.write_bytes(b"\xff\xfe\x00binary")
        assert self.cls.extract_fields(p) == {}


class TestCheckSync:
    def test_par_perfecto(self, sync_env):
        cls, posts = sync_env
        write_post(posts / "post.mdx")
        write_post(posts / "en" / "post.mdx")
        assert cls.check_sync() == ([], [])

    def test_pt_sem_en_e_erro(self, sync_env):
        cls, posts = sync_env
        write_post(posts / "post.mdx", title="Sem par")
        errors, _ = cls.check_sync()
        assert len(errors) == 1
        assert "post.mdx" in errors[0]

    def test_hidden_nao_exige_par(self, sync_env):
        # hidden: true eh fixture de release, nao pendencia de traducao
        cls, posts = sync_env
        write_post(posts / "post.mdx", hidden=True)
        errors, warnings = cls.check_sync()
        assert errors == []

    def test_en_sem_pt_so_avisa(self, sync_env):
        cls, posts = sync_env
        write_post(posts / "en" / "post.mdx")
        errors, warnings = cls.check_sync()
        assert errors == []
        assert len(warnings) == 1
        assert "EN sem PT" in warnings[0]

    def test_mesma_chave_implica_mesmo_projeto(self, sync_env):
        # Invariante: a chave de pareamento EH (date, project) — dois posts que
        # compartilham a chave tem, por construcao, o mesmo project. O ramo
        # "project MISMATCH" de check_sync() portanto nao dispara nunca; este
        # testetrava o invariante para ninguem "consertar" as cegas.
        cls, posts = sync_env
        write_post(posts / "post.mdx", project="lifelog", date="2026-12-05")
        write_post(posts / "en" / "post.mdx", project="lifelog", date="2026-12-05")
        errors, _ = cls.check_sync()
        assert errors == []

        # mesma data, projeto diferente => chaves diferentes => nao eh par:
        # o par some e o guard acusa "PT sem EN" (erro), nao warning. O
        # invariante que este teste trava eh a CHAVE, nao a ausencia de erro.
        write_post(posts / "outro.mdx", project="yurumi", date="2026-12-05")
        errors, warnings = cls.check_sync()
        assert any("outro.mdx" in e for e in errors), "par desfeito precisa ser erro"
        assert not any("outro.mdx" in w for w in warnings), "e nao virar warning"
        # o par original continua intacto (nao foi arrastado pelo desemparelhamento)
        assert not any("post.mdx" in e for e in errors)

    def test_hidden_pt_sem_en_nao_erro(self, sync_env):
        # hidden: true eh fixture de release, nao exige par EN
        cls, posts = sync_env
        write_post(posts / "post.mdx", hidden=True, title="So PT")
        errors, _ = cls.check_sync()
        assert errors == []

    def test_extract_fields_hidden_boolean(self, sync_env):
        cls, posts = sync_env
        p = write_post(posts / "post.mdx", hidden=True)
        f = cls.extract_fields(p)
        assert f["hidden"] == "true"


# ---------------------------------------------------------------------------
# check-post-content.py — receita de operacao no artigo público
# ---------------------------------------------------------------------------

@pytest.fixture
def content_env(tmp_path, monkeypatch):
    cpc = load("check_post_content")
    pt = tmp_path / "posts"
    en = pt / "en"
    pt.mkdir(parents=True)
    en.mkdir()
    monkeypatch.setattr(cpc, "POSTS_PT", pt)
    monkeypatch.setattr(cpc, "POSTS_EN", en)
    monkeypatch.setattr(cpc, "ROOT", tmp_path)
    return cpc, pt, en


def run_content(cpc, *flags):
    argv = sys.argv
    try:
        sys.argv = ["check-post-content.py", *flags]
        return cpc.main()
    finally:
        sys.argv = argv


class TestParse:
    def setup_method(self):
        self.cpc = load("check_post_content")

    def test_separa_frontmatter_e_corpo(self, tmp_path):
        p = write_post(tmp_path / "p.mdx", body="\ncorpo do post\n")
        text, body, hidden = self.cpc.parse(p)
        assert "tags:" in text and "tags:" not in body
        assert "corpo do post" in body
        assert hidden is None

    def test_hidden_true_e_false(self, tmp_path):
        a = write_post(tmp_path / "a.mdx", hidden=True)
        b = write_post(tmp_path / "b.mdx", hidden=False)
        assert self.cpc.parse(a)[2] is True
        assert self.cpc.parse(b)[2] is False


class TestMainCheckPostContent:
    def test_post_limpo_passa_no_strict(self, content_env, capsys):
        cpc, pt, en = content_env
        write_post(pt / "post.mdx", body="\nExplicacao do problema, sem receita.\n")
        assert run_content(cpc, "--strict") == 0
        assert "0 erros" in capsys.readouterr().out

    def test_e1_caminho_absoluto_do_host(self, content_env, capsys):
        cpc, pt, en = content_env
        write_post(pt / "post.mdx", body="\nRode em /home/samuel/projetos/lifelog e veja.\n")
        assert run_content(cpc, "--strict") == 1
        out = capsys.readouterr().out
        assert "E1" in out and "post.mdx" in out

    def test_e2_ultimo_elemento_bloco_de_operacao(self, content_env, capsys):
        cpc, pt, en = content_env
        body = "\nTexto que explica o problema.\n\n```bash\nsystemctl restart lifelog\n```\n"
        write_post(pt / "post.mdx", body=body)
        assert run_content(cpc, "--strict") == 1
        out = capsys.readouterr().out
        assert "E2" in out

    def test_e2_nao_acusa_bloco_no_meio_do_corpo(self, content_env, capsys):
        cpc, pt, en = content_env
        body = ("\nComo reproducir:\n\n```bash\ngit log --oneline -1\n```\n\n"
                "E ai a explicacao do que isso significa.\n")
        write_post(pt / "post.mdx", body=body)
        assert run_content(cpc, "--strict") == 0
        out = capsys.readouterr().out
        assert "E2" not in out

    def test_e3_rodape_de_oculto_em_post_publicado(self, content_env, capsys):
        cpc, pt, en = content_env
        body = ("\nTexto do post publicado.\n\n"
                "*Este post está oculto e aguarda liberação manual.*\n")
        write_post(pt / "post.mdx", hidden=False, body=body)
        assert run_content(cpc, "--strict") == 1
        assert "E3" in capsys.readouterr().out

    def test_e3_nao_acusa_post_oculto(self, content_env, capsys):
        cpc, pt, en = content_env
        body = ("\nTexto do post oculto.\n\n"
                "*Este post está oculto e aguarda liberação manual.*\n")
        write_post(pt / "post.mdx", hidden=True, body=body)
        assert run_content(cpc, "--strict") == 0

    def test_e4_receita_proprietaria_do_tatuengine(self, content_env, capsys):
        cpc, pt, en = content_env
        write_post(pt / "post.mdx", project="tatuengine",
                   body="\nO codec BlockLens comprime 114x e valida com MSE 3.7e-9.\n")
        assert run_content(cpc, "--strict") == 1
        out = capsys.readouterr().out
        assert out.count("E4") >= 2

    def test_w2_caminho_de_disco_nao_bloqueia(self, content_env, capsys):
        # o caminho pode ser o ASSUNTO do post (post sobre migracao de disco)
        cpc, pt, en = content_env
        write_post(pt / "post.mdx", body="\nO acervo estava em /mnt/c/Program antes.\n")
        assert run_content(cpc, "--strict") == 0
        assert "0 erros" in capsys.readouterr().out

    def test_conta_os_dois_idiomas(self, content_env, capsys):
        cpc, pt, en = content_env
        write_post(pt / "a.mdx")
        write_post(en / "b.mdx")
        run_content(cpc)
        assert "2 posts" in capsys.readouterr().out

    def test_w1_bloco_operacao_meio_nao_bloqueia(self, content_env, capsys):
        # W1: bloco de operacao no meio do corpo nao bloqueia (pode ser assunto)
        cpc, pt, en = content_env
        body = ("\nVeja como:\n\n```bash\nnpx playwright test\n```\n\n"
                "Mas isso eh so um exemplo, o post continua.\n")
        write_post(pt / "post.mdx", body=body)
        assert run_content(cpc, "--strict") == 0
        out = capsys.readouterr().out
        assert "0 erros" in out


# ---------------------------------------------------------------------------
# validate-fatos.py — posse do SHA pelo projeto (21/12/2026)
# ---------------------------------------------------------------------------

class TestValidateFatos:
    @pytest.fixture(autouse=True)
    def _mod(self):
        self.vf = load("validate_fatos")

    def test_sha_so_digitos_com_pista_de_commit_e_pego(self):
        assert "5589826" in self.vf.shas_in("O commit `5589826` fechou o gap.")
        # numero solto (max-age em segundos) nao vira candidato a commit
        assert "31536000" not in self.vf.shas_in("Cache-Control: max-age=31536000, immutable")

    def test_sha_em_url_e_id_de_cron_sao_ignorados(self):
        assert self.vf.shas_in("https://staging.seu.pet/qr/73ecdc927b21/") == set()
        assert self.vf.shas_in("roda no host (cron `c31da231c70f`, no_agent)") == set()

    def test_hex_longo_invalido_e_pego(self):
        encontrados = self.vf.shas_in("commit 5589826a8e1f3d4c5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1e2f3a4b5c6d7e8f9")
        assert encontrados, "hex de 45 caracteres tem que entrar como candidato"

    def test_commit_só_no_lifelog_em_post_de_outro_projeto_reprova(self, tmp_path, monkeypatch):
        monkeypatch.setattr(self.vf, "sha_repos", lambda _sha: [Path("/tmp/lifelog-repo")])
        monkeypatch.setattr(self.vf, "_eh_repo_do_lifelog", lambda _r: True)
        post = tmp_path / "p.mdx"
        post.write_text(
            "---\ntitle: x\ndate: 2026-12-20\nproject: tatuengine\n---\n"
            "O commit `5589826d` explica o gargalo.\n",
            encoding="utf-8",
        )
        probs = self.vf.audit_post(post)
        assert any("so existe no proprio lifelog" in p for p in probs), probs

    def test_commit_no_repo_do_proprio_projeto_passa(self, tmp_path, monkeypatch):
        monkeypatch.setattr(self.vf, "sha_repos", lambda _sha: [Path("/tmp/TatuEngine")])
        monkeypatch.setattr(self.vf, "_eh_repo_do_lifelog", lambda _r: False)
        post = tmp_path / "p.mdx"
        post.write_text(
            "---\ntitle: x\ndate: 2026-12-20\nproject: tatuengine\n---\n"
            "O commit `5589826d` explica o gargalo.\n",
            encoding="utf-8",
        )
        assert self.vf.audit_post(post) == []

    def test_path_de_monorepo_com_prefixo_ui(self, tmp_path, monkeypatch):
        repo = tmp_path / "Arachne-src"
        (repo / "ui" / "scripts").mkdir(parents=True)
        (repo / "ui" / "scripts" / "probe.mjs").write_text("// probe", encoding="utf-8")
        monkeypatch.setattr(self.vf, "repos", lambda: [repo])
        assert self.vf.path_exists("scripts/probe.mjs")

    def test_exemplos_explicitos_de_fabricacao_nao_bloqueiam(self):
        pt = (
            "Passou com dados inventados: commits `a1b2c3d`, `4e5f6a7`, "
            "scripts `verify-post-size.sh` que nao existem e "
            "`src/components/PostQuality.test.ts` fora do acervo.\n"
            "O commit `7d1868f0` e real.\n"
        )
        assert self.vf.shas_in(pt) == {"7d1868f0"}
        assert self.vf.paths_in(pt) == set()
        en = (
            "Passed with invented data: commits `a1b2c3d`, `4e5f6a7`, "
            "scripts `verify-post-size.sh` that do not exist and "
            "`src/components/PostQuality.test.ts` outside the archive.\n"
            "The commit `7d1868f0` is real.\n"
        )
        assert self.vf.shas_in(en) == {"7d1868f0"}
        assert self.vf.paths_in(en) == set()
