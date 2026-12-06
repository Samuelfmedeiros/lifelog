#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Guardião da COLETA da camada Python — nasce do gap "pytest 0/40".

Rodada 2 (06/12/2026): o runner do loop media `pytest: 0/40` e a camada Python
inteira saia reprovada sem rodar UM teste. Causas medidas, todas silenciosas:

1. `python3 -m pytest` na raiz coletava 0 testes (sem `testpaths`) — o runner
   esperava 600s por uma colecao que nunca comecava. Curado pelo pytest.ini
   (commit 5334a8a). Este guard falha se alguem remover o `testpaths`.
2. rename de modulo com hifen (check_tags -> check-tags) quebrava o loader de
   scripts/test_gates.py com FileNotFoundError na COLETA — 36 testes caiam
   juntos. Curado no loader (commit e02bb9d).
3. interpretador sem pytest instalado: a camada "passa" com 0 testes. Nada no
   repo cura isso — por isso o guard mede a coleta com o MESMO interpretador
   que esta rodando a suite (`sys.executable`), que e o que o runner usa.

O que este arquivo afirma: `pytest --co` na raiz do repo coleta a camada
inteira (49 testes medidos em 06/12/2026: 36 + 6 + 7) nas invocacoes que o
runner e o CI usam de verdade — sem rede, sem build, sem servidor.

Roda com: python3 -m pytest -q          (testpaths=scripts, ver pytest.ini)
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS = os.path.join(ROOT, "scripts")

# Medido em 06/12/2026: test_gates 36 + test_cover_gate 6 + test_cover_brief 7.
# PISO, nao teto: teste novo entrando aumenta a contagem sem quebrar o guarda.
ESPERADO = 49
ARQUIVOS = ("test_gates.py", "test_cover_gate.py", "test_cover_brief.py")


def coletar(*args):
    """Roda `pytest --co` (so coleta, nao executa) no repo, sem escrever nada."""
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")
    return subprocess.run(
        [sys.executable, "-m", "pytest", "--co", "-q", "-p", "no:cacheprovider"] + list(args),
        cwd=ROOT,
        capture_output=True,
        text=True,
        env=env,
        timeout=180,
    )


def contar(saida):
    """Ultimo 'N tests collected' da saida (o resumo vem no fim)."""
    achados = re.findall(r"(\d+)\s+tests?\s+collected", saida)
    return int(achados[-1]) if achados else None


def ini_tem_testpaths(texto):
    """Predicado do guarda, isolado para ser contra-provado (rodada 3).

    Antes era um `re.search` enterrado no assert: ninguem conseguia provar que
    ele reprova o ini quebrado, e um guarda que nunca falha nao protege nada.
    """
    return re.search(r"^testpaths\s*=\s*scripts\b", texto, re.MULTILINE) is not None


class TestColetaCamadaPython:
    def test_pytest_ini_mantem_testpaths_scripts(self):
        ini = os.path.join(ROOT, "pytest.ini")
        assert os.path.exists(ini), (
            "pytest.ini sumiu — `python3 -m pytest` na raiz volta a coletar 0 "
            "testes e o runner reprova a camada com 'pytest 0/40'"
        )
        texto = open(ini, encoding="utf-8").read()
        assert ini_tem_testpaths(texto), (
            "pytest.ini sem `testpaths = scripts`: a colecao bare volta a ser "
            "vazia (regressao do 'pytest 0/40')"
        )

    def test_arquivos_da_camada_existem(self):
        for nome in ARQUIVOS:
            assert os.path.exists(os.path.join(SCRIPTS, nome)), (
                "arquivo de teste sumiu: %s — a camada encolhe em silencio" % nome
            )

    def test_coleta_bare_conta_a_camada_inteira(self):
        r = coletar()
        assert r.returncode == 0, "pytest --co falhou:\n%s\n%s" % (r.stdout, r.stderr)
        total = contar(r.stdout)
        assert total is not None, "saida sem contagem de coleta:\n%s" % r.stdout
        assert total >= ESPERADO, (
            "coletou %d testes, esperado >= %d — camada Python encolhendo "
            "(regressao do 'pytest 0/40')" % (total, ESPERADO)
        )

    def test_path_explicito_bate_com_a_coleta_bare(self):
        """`pytest` e `pytest scripts` tem que concordar — o CI usa as duas."""
        bare = contar(coletar().stdout)
        explicito = coletar("scripts")
        assert explicito.returncode == 0, explicito.stdout + explicito.stderr
        com_path = contar(explicito.stdout)
        assert bare is not None and com_path is not None and bare == com_path, (
            "colecao divergente: bare=%s path=%s" % (bare, com_path)
        )