#!/usr/bin/env python3
"""Teste seco da rota Cloudflare Workers AI em regen-covers-ai.py (09/12/2026).

Rede NUNCA é tocada: _baixar_cf é substituído por stub.
Prova tres contratos da migracao Worker->CF:
  1. _baixar_cf devolvendo None (falha de fetch/credencial) NAO grava capa
     e NAO vaza .try*.tmp em public/covers/.
  2. Multi-variante: a 1a variante reprovada no gate (escura) nao encerra a
     geracao; a 2a (clara) passa e grava 2100x900 WEBP no path final — nunca
     "a melhor das ruins" (regra do Samuel, cover_gate).
  3. O gate do LifeLog mede branco como R>230 E G>230 E B>230: o stub usa
     fundo (250,246,215) justamente porque (250,246,235) REPROVARIA por
     branco (64%) — armadilha real medida neste teste em 09/12/2026.

Uso: python3 scripts/regen_covers_cf_check.py

28/12/2026 (#5023): renomeado de test_regen_covers_cf.py. O arquivo era um
script (roda no top-level e termina com sys.exit), mas o nome casava com
python_files=test_*.py do pytest.ini: a colecao importava o modulo, o
sys.exit(0) derrubava a sessao e `pytest -q` na suíte inteira morria com
INTERNALERROR SystemExit — reproduzido na arvore base a782f70b, ou seja,
anterior a qualquer mudanca de teste. Fora do padrao test_*, o runner nao o
coleta mais e ele continua rodando direto, como sempre foi desenhado.
"""
import importlib.util
import io
import os
import sys

SCRIPTS = os.path.dirname(os.path.abspath(__file__))
COVERS = os.path.join(os.path.dirname(SCRIPTS), "public", "covers")
sys.path.insert(0, SCRIPTS)
os.environ["LIFELOG_COVER_TRIES"] = "3"

spec = importlib.util.spec_from_file_location(
    "regen", os.path.join(SCRIPTS, "regen-covers-ai.py"))
regen = importlib.util.module_from_spec(spec)
spec.loader.exec_module(regen)

from PIL import Image, ImageDraw  # noqa: E402

SLUG = "zz-teste-seco-cf"
OUT = os.path.join(COVERS, f"{SLUG}.webp")
# L~245 => brightness ~96% (>=80); B=215 <=230 => nao conta como branco.
BG = (250, 246, 215)


def img_clara():
    im = Image.new("RGB", (1024, 1024), BG)
    d = ImageDraw.Draw(im)
    for cx, cy, r, c in [(200, 300, 150, (253, 230, 138)),
                         (700, 400, 180, (196, 181, 253)),
                         (512, 700, 120, (167, 243, 208)),
                         (400, 150, 90, (251, 207, 232))]:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=c)
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return buf.getvalue()


def img_escura():
    im = Image.new("RGB", (1024, 1024), (10, 12, 20))
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return buf.getvalue()


def limpa():
    for f in os.listdir(COVERS):
        if f.startswith(SLUG):
            os.unlink(os.path.join(COVERS, f))


def tmp_vazado():
    return [f for f in os.listdir(COVERS) if ".try" in f]


falhas = []

# --- 1) fetch falhando: nada gravado, nada vazando -------------------------
regen._baixar_cf = lambda p: None
if regen.generate(SLUG):
    falhas.append("generate() devia falhar com _baixar_cf=None")
if os.path.exists(OUT):
    falhas.append("gravou capa com fetch falho")
if tmp_vazado():
    falhas.append("vazou .try*.tmp apos falha de fetch")

# --- 2) multi-variante: escura reprova, clara grava -------------------------
estado = {"n": 0}


def stub(p):
    estado["n"] += 1
    return img_escura() if estado["n"] == 1 else img_clara()


regen._baixar_cf = stub
if not regen.generate(SLUG):
    falhas.append("generate() devia passar na variante 2")
else:
    im = Image.open(OUT)
    if im.size != (2100, 900):
        falhas.append(f"dims errados: {im.size}")
    if im.format != "WEBP":
        falhas.append(f"formato errado: {im.format}")
if tmp_vazado():
    falhas.append("vazou .try*.tmp apos gravar")

limpa()
print("FALHAS:", falhas if falhas else "nenhuma")
sys.exit(1 if falhas else 0)