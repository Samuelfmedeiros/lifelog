#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Contra-provas do guarda de coleta + os silencios que sobraram (rodada 3).

Nasce do gap da rodada 3 (06/12/2026), que repetiu o da rodada 2:
"pytest: 0/40 — FAILED scripts/tests/test_campanha_antiempilhamento.py".
A rodada 2 ja tinha curado a coleta (pytest.ini com testpaths, loader tolerante
a hifen, scripts/test_coleta.py afirmando 49+ testes coletados). Medindo de novo
sobraram tres silencios da MESMA familia — o runner olha um numero que nao
corresponde a realidade e ninguem prova o contrario:

1. GUARDA VACUO — ninguem provava que o predicado do ini reprova o ini
   quebrado. Um guarda que nunca falha nao protege nada.
2. OPCAO FANTASMA — `timeout = 60` (pytest-timeout) morava no pytest.ini sem
   plugin instalado: pytest 9.2.0 registra so anyio e emitia
   "Unknown config option: timeout" em TODA rodada (1 warning por execucao).
   Alem do ruido, o teto contra hang nao existia. Medido: opcao core
   `faulthandler_timeout=3` com teste dormindo 30s so despeja o traceback e o
   processo termina so aos 30s — nao mata.
3. CAMINHO INEXISTENTE — `pytest <path que nao existe>` imprime
   "no tests collected in 0.00s" ANTES do ERROR e sai rc=4. Um parser que casa
   a primeira contagem le 0 e conclui "camada Python nao existe", que eh a
   leitura que gerou o proprio gap desta rodada (o path do gap,
   scripts/tests/test_campanha_antiempilhamento.py, nao existe neste repo).

Este arquivo nao muda producao: so afirma. Roda com:
    python3 -m pytest -q          (testpaths=scripts, ver pytest.ini)
"""
import os
import subprocess
import sys
import time

import test_coleta

ROOT = test_coleta.ROOT
SCRIPTS = test_coleta.SCRIPTS
ESPERADO = test_coleta.ESPERADO
ARQUIVOS = test_coleta.ARQUIVOS

# Folga de 20x sobre o medido (06/12/2026: ~1,5s para coletar 53 testes).
# Teto alto de proposito: o assert eh contra hang, nao contra lentidao.
TETO_COLETA_S = 30


class TestContraProvaPredicadoIni:
    """Prova que ini_tem_testpaths reprova os ini quebrados — senao o guarda
    da rodada 2 seria decorativo."""

    def test_aceita_o_ini_real(self):
        texto = open(os.path.join(ROOT, "pytest.ini"), encoding="utf-8").read()
        assert test_coleta.ini_tem_testpaths(texto)

    def test_reprova_ini_sem_testpaths(self):
        assert not test_coleta.ini_tem_testpaths("[pytest]\naddopts = -ra\n")

    def test_reprova_testpaths_apontando_para_outro_lugar(self):
        assert not test_coleta.ini_tem_testpaths("[pytest]\ntestpaths = e2e\n")

    def test_reprova_testpaths_comentado(self):
        assert not test_coleta.ini_tem_testpaths("[pytest]\n# testpaths = scripts\n")

    def test_reprova_typo_no_nome_da_opcao(self):
        # `testpath` (singular) nao existe: a coleta continua bare e vazia.
        assert not test_coleta.ini_tem_testpaths("[pytest]\ntestpath = scripts\n")

    def test_reprova_valor_so_parecido(self):
        assert not test_coleta.ini_tem_testpaths("[pytest]\ntestpaths = scripts_old\n")


class TestContraProvaContador:
    """O contador decidia sozinho o veredito da camada inteira."""

    def test_ultima_contagem_vence(self):
        # pitfall documentado no gate: a primeira contagem sequestra a nota.
        saida = "3 tests collected\n----\n53 tests collected in 1.40s\n"
        assert test_coleta.contar(saida) == 53

    def test_sem_contagem_devolve_none(self):
        assert test_coleta.contar("ERROR: file or directory not found: x\n") is None

    def test_zero_coletado_nao_e_numerico(self):
        # "no tests collected" precisa continuar None: se fosse 0, o guarda
        # passaria a comparar 0 >= 49 e reprovar por motivo errado.
        assert test_coleta.contar("no tests collected in 0.00s") is None


class TestCaminhoInexistenteNaoEhCamadaVazia:
    def test_rc_e_error_explicitos(self):
        r = test_coleta.coletar("scripts/tests/nao-existe.py")
        assert r.returncode != 0, (
            "pytest com path inexistente retornou 0: um runner que le so o "
            "return code aprova camada inexistente\n%s" % r.stdout
        )
        assert "ERROR" in (r.stdout + r.stderr), (
            "pytest com path inexistente nao acusou ERROR:\n%s\n%s"
            % (r.stdout, r.stderr)
        )

    def test_contador_nao_le_zero_onde_ha_erro(self):
        # O racional do gap: "no tests collected" aparece ANTES do ERROR.
        r = test_coleta.coletar("scripts/tests/nao-existe.py")
        assert test_coleta.contar(r.stdout) is None, (
            "saida com erro de coleta produziu contagem — o parser do runner "
            "pode ler 0 e concluir que a camada sumiu"
        )


class TestIniSemOpcaoFantasma:
    def test_coleta_nao_avisa_opcao_desconhecida(self):
        # 06/12/2026: pytest-timeout naoesta instalado neste interpretador e
        # `timeout = 60` avisava em toda rodada sem proteger de nada.
        r = test_coleta.coletar()
        combo = r.stdout + r.stderr
        assert "Unknown config option" not in combo, (
            "pytest.ini tem opcao que o interpretador nao reconhece — o teto "
            "prometido nao existe:\n%s" % combo
        )

    def test_ini_nao_declara_timeout_sem_plugin(self):
        import re

        linhas = open(os.path.join(ROOT, "pytest.ini"), encoding="utf-8").read().splitlines()
        opcoes = [ln for ln in linhas if ln.strip() and not ln.strip().startswith("#")]
        declaradas = [ln for ln in opcoes if re.match(r"^\s*timeout\s*=", ln)]
        assert not declaradas, (
            "pytest.ini voltou a declarar `timeout` sem pytest-timeout "
            "instalado (opcao fantasma — ver test_coleta_guardas): %r" % declaradas
        )


class TestParidadeDeInterpretador:
    def test_interprete_da_suite_tem_pytest(self):
        # test_coleta.coletar() usa sys.executable. Se o interprete que roda a
        # suite nao tiver pytest, a camada "passa" com zero testes medidos.
        r = subprocess.run(
            [sys.executable, "-m", "pytest", "--version"],
            cwd=ROOT, capture_output=True, text=True, timeout=60,
        )
        assert r.returncode == 0, "interprete %s sem pytest:\n%s" % (
            sys.executable, r.stdout + r.stderr
        )


class TestColetaNaoTrava:
    def test_colecao_cabe_no_teto(self):
        # Falta o teto por teste (pytest-timeout ausente); sobra este, real.
        ini = time.time()
        r = test_coleta.coletar()
        durou = time.time() - ini
        assert r.returncode == 0, r.stdout + r.stderr
        assert test_coleta.contar(r.stdout) is not None, r.stdout
        assert durou < TETO_COLETA_S, (
            "coleta levou %.1fs (teto %ds) — hang silencioso na camada Python"
            % (durou, TETO_COLETA_S)
        )


class TestCadaArquivoColetaSozinho:
    def test_cada_arquivo_tem_teste_proprio(self):
        # Um arquivo que passa a coletar 0 nao derruba o total (49 e piso), e a
        # camada perderia aquele bloco em silencio.
        for nome in ARQUIVOS:
            r = test_coleta.coletar(os.path.join("scripts", nome))
            assert r.returncode == 0, "%s:\n%s\n%s" % (nome, r.stdout, r.stderr)
            total = test_coleta.contar(r.stdout)
            assert total is not None and total >= 1, (
                "%s coletou %s testes — bloco inteiro silenciado" % (nome, total)
            )