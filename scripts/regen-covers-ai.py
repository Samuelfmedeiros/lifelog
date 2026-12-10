#!/usr/bin/env python3
"""Regenera capas AI (Cloudflare Workers AI — FLUX.1-schnell, cota gratuita) para slugs específicos.

Uso:
  python3 regen-covers-ai.py                      # alvos padrão (3 últimos + dogwalk)
  python3 regen-covers-ai.py <slug1> <slug2>      # só os informados (project/title lidos do frontmatter)

Requisitos:
  - Rede disponível. Rota vigente: Cloudflare Workers AI
    (@cf/black-forest-labs/flux-1-schnell), cota gratuita diária.
    Credenciais vêm de ambiente: LIFELOG_CF_ACCOUNT_ID + LIFELOG_CF_AI_TOKEN
    (fallback: CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_FULL_TOKEN/CLOUDFLARE_API_TOKEN).
  - O script precisa rodar num Python que enxergue o repo (nativo Windows via
    UNC ou WSL).

Histórico de rotas (09/12/2026):
  - Worker Cloudflare FLUX próprio (lifelog-capa.samuelandrademedeiors.workers.dev)
    MORTO: NXDOMAIN no DNS e antes dele a cota diária tinha esgotado (erro 4006).
  - Pollinations.ai (model=flux, grátis): REPROVADO pelo gate de pixels — o
    serviço devolve cena ESCURA (28–48% brilho) ignorando o "no dark areas",
    e o gate do LifeLog exige >=80% (tema claro). Sem salvar "a melhor das
    ruins": falha alto.
  - NVIDIA NIM flux.1-dev: endpoint devolve 404 (modelo saiu do catálogo).
  - Rota atual: Cloudflare Workers AI FLUX.1-schnell — mesma faixa de brilho
    do acervo (85–95%), fundo creme, sem marca d'água, sem custo.

A saída é WEBP 2100x900 gravada em public/covers/<slug>.webp (force=True sobrescreve).

Baseado na sessão 14/08/2026: capas PIL regeneradas com draw_project_icon ficaram
com brightness ~28 (parecem "sem imagem"); capas AI ficam ~130+.
"""
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request

import cover_brief  # noqa: F401  (modulo carregado cedo, ver build_prompt)
# Repo físico: trocar para \\\\wsl$\\kali-linux\\home\\samuel\\projetos\\lifelog no Windows nativo
LIFELOG_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
COVERS_DIR = os.path.join(LIFELOG_DIR, "public/covers")
POSTS_DIR = os.path.join(LIFELOG_DIR, "src/content/posts")

# --- rota vigente de imagem (Cloudflare Workers AI, cota gratuita diária) ---
# FLUX.1-schnell é o único modelo grátis sondado que devolve a arte CLARA que o
# gate exige (Pollinations devolvia cena escura; NIM flux.1-dev deu 404).
# Limitações medidas em 09/12/2026:
#   - não aceita seed nem width/height (HTTP 400): sempre 1024x1024;
#   - não-determinístico: cada chamada já é uma variante nova — as 3 tentativas
#     do gate não precisam de seed manual;
#   - steps acima de 4 pioram o acabamento (steps 3 mediram 62% de brilho).
# Resposta: JSON {"result": {"image": <base64 PNG>}}.
# Credenciais por ambiente (nunca no código):
CF_ACCOUNT_VARS = ("LIFELOG_CF_ACCOUNT_ID", "CLOUDFLARE_ACCOUNT_ID")
CF_TOKEN_VARS = ("LIFELOG_CF_AI_TOKEN", "CLOUDFLARE_FULL_TOKEN", "CLOUDFLARE_API_TOKEN")
CF_MODEL = "@cf/black-forest-labs/flux-1-schnell"
CF_STEPS = 4
CF_AI_BASE = "https://api.cloudflare.com/client/v4/accounts"
COVER_W, COVER_H = 2100, 900
FETCH_TIMEOUT = 180
MIN_IMG_BYTES = 20_000


def _credenciais_cf():
    """Lê conta/token do ambiente; None se faltar (falha alto, sem chamar rede)."""
    conta = next((os.environ[v] for v in CF_ACCOUNT_VARS if os.environ.get(v)), "")
    token = next((os.environ[v] for v in CF_TOKEN_VARS if os.environ.get(v)), "")
    if not conta or not token:
        return None
    return conta, token


def _baixar_cf(prompt):
    """POST no Workers AI; retorna bytes PNG ou None.

    Cota/rate respondem 402/429/5xx: backoff 10-30s, até 4 tentativas.
    HTTP 400 também é temporário aqui (a moderação de conteúdo do FLUX barra
    aleatoriamente uma variante): retenta até 4 vezes. 4xx de credencial ou
    conta problemática (401/403) desiste na hora. O corpo do erro é logado
    (até 200 chars) para diagnosticar sem adivinhar.
    """
    cred = _credenciais_cf()
    if not cred:
        print("  cf: credencial ausente "
              "(LIFELOG_CF_ACCOUNT_ID/LIFELOG_CF_AI_TOKEN ou CLOUDFLARE_*)")
        return None
    conta, token = cred
    url = f"{CF_AI_BASE}/{conta}/ai/run/{CF_MODEL}"
    corpo = json.dumps({"prompt": prompt, "steps": CF_STEPS}).encode()
    for tentativa in range(4):
        try:
            req = urllib.request.Request(url, data=corpo, headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
                "User-Agent": "LifeLog-Cover-Generator/3.0",
            })
            with urllib.request.urlopen(req, timeout=FETCH_TIMEOUT) as resp:  # nosec B310 - https fixo
                d = json.loads(resp.read())
            b64 = d.get("result", {}).get("image")
            if not b64:
                print(f"  cf: resposta sem imagem ({str(d)[:120]})")
                return None
            img = base64.b64decode(b64)
            if len(img) >= MIN_IMG_BYTES and img[:3] in (b"\xff\xd8\xff", b"\x89PN"):
                return img
            print(f"  cf: resposta pequena/inválida ({len(img)} bytes)")
        except urllib.error.HTTPError as e:
            try:
                corpo_err = e.read().decode("utf-8", "replace")[:200]
            except Exception:  # noqa: BLE001 - corpo ilegível não deve mascarar o código
                corpo_err = "<sem corpo>"
            print(f"  cf HTTP {e.code}: {e.reason} | {corpo_err}")
            # 400 aqui costuma ser moderação de conteúdo do FLUX (prompt
            # bloqueado), não payload inválido: tentar variante nova adianta.
            # 4xx de credencial/conta continua desistindo na hora.
            if e.code in (400, 402, 429) or 500 <= e.code < 600:
                pass
            else:
                return None
        except Exception as e:  # noqa: BLE001 - qualquer falha de rede vira retry
            print(f"  cf ERRO: {type(e).__name__}: {e}")
        if tentativa < 3:
            time.sleep(10 + tentativa * 10)
    return None


def _para_21x9_webp(img_bytes, path):
    """Recorta a faixa 21:9 do CENTRO do quadro e grava WEBP 2100x900.

    CROP FILL: a arte preenche o quadro inteiro (letterbox foi reprovado pelo
    Samuel em 15/11/2026). O Workers AI devolve 1024x1024; cortamos a faixa
    central 1024x439 (~21:9) e escalamos para 2100x900. O prompt do
    cover_brief já pede o assunto no terço central, então o corte não decepa
    o sujeito.

    Retorna False (sem apagar nada) se PIL estiver ausente ou os bytes não
    abrirem como imagem — nunca grava lixo no path.
    """
    try:
        import io

        from PIL import Image
    except ImportError:
        print("  AVISO: PIL ausente, nao da para recortar 21:9")
        return False
    try:
        art = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    except Exception as exc:  # noqa: BLE001 - PIL levanta tipos variados
        print(f"  AVISO: bytes nao abriram como imagem ({type(exc).__name__})")
        return False
    w, h = art.size
    alvo = COVER_W / COVER_H
    if w / h > alvo:  # mais largo que 21:9: corta as laterais
        nova_w = int(round(h * alvo))
        left = (w - nova_w) // 2
        art = art.crop((left, 0, left + nova_w, h))
    else:            # mais alto (ex.: 1024x1024): corta acima e abaixo
        nova_h = int(round(w / alvo))
        top = (h - nova_h) // 2
        art = art.crop((0, top, w, top + nova_h))
    art = art.resize((COVER_W, COVER_H), Image.LANCZOS)
    art.save(path, "WEBP", quality=92, method=6)
    return True


def parse_frontmatter(content):
    m = re.search(r"^---\s*\n(.*?)\n---", content, re.S)
    if not m:
        return {}
    fm = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            fm[k.strip()] = v.strip().strip('"').strip("'")
    return fm


def read_meta(slug):
    """Lê project + title do frontmatter do post (procura na raiz e em en/)."""
    for sub in ("", "en/"):
        p = os.path.join(POSTS_DIR, sub, f"{slug}.mdx")
        if os.path.exists(p):
            fm = parse_frontmatter(open(p, encoding="utf-8").read())
            return fm.get("project", "descobertas"), fm.get("title", slug)
    return "descobertas", slug


from cover_brief import build_prompt, read_brief
import cover_gate



def _compose_21x9(path, w=COVER_W, h=COVER_H):
    """Rede de segurança: reenquadra para o padrao 21:9 do acervo se preciso.

    CROP FILL: escala a arte para COBRIR 2100x900 e corta o excedente vertical
    no centro. A arte preenche o quadro inteiro. Na rota Workers AI o arquivo
    ja chega 2100x900 (_para_21x9_webp), entao aqui vira no-op — fica só para
    garantir que nada entre no acervo fora do padrao.

    Histórico: a versão anterior fazia letterbox (arte quadrada inteira ao
    centro, fundo blur nas laterais). Samuel reprovou em 15/11/2026 — "capa tá
    no formato errado": sobravam duas faixas borradas de ~600px e o assunto
    ficava pequeno no meio. Capa de LifeLog é arte cheia, sem barra.
    """
    try:
        from PIL import Image
    except ImportError:
        print("  AVISO: PIL ausente, capa fica quadrada")
        return False
    try:
        art = Image.open(path).convert("RGB")
    except Exception as exc:
        print(f"  AVISO: nao abriu a capa para recorte 21:9 ({type(exc).__name__})")
        return False
    if abs(art.width / art.height - w / h) < 0.05:
        return True  # ja esta no padrao

    scale = max(w / art.width, h / art.height)
    nw, nh = max(w, int(round(art.width * scale))), max(h, int(round(art.height * scale)))
    art = art.resize((nw, nh), Image.LANCZOS)
    left = (nw - w) // 2
    top = (nh - h) // 2
    art = art.crop((left, top, left + w, top + h))
    art.save(path, "WEBP", quality=92, method=6)
    print(f"  crop fill 21:9 aplicado: {w}x{h} (escala {scale:.2f})")
    return True


def normalize_to_webp(path):
    """Garante WEBP real no path: rotas antigas as vezes devolviam JPEG cru.

    JPEG salvo com extensao .webp passa no browser (sniffing), mas confunde
    o watchdog de capas, que trata 'nao e webp real' como suspeita.
    """
    try:
        with open(path, "rb") as f:
            head = f.read(12)
    except OSError:
        return False
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return True
    if not shutil.which("ffmpeg"):
        print("  AVISO: arquivo nao e WEBP real e ffmpeg esta ausente")
        return False
    tmp = path + ".tmp.webp"
    origem_bytes = os.path.getsize(path)
    # Fonte JPEG comprime MUITO melhor que PNG/WebP num reencode WebP de
    # qualidade 92 — medido 11/11/2026: Worker devolveu JPEG 1024x1024 de
    # 336.169 bytes e o WebP saiu 70.934 (21%). O limite unico de 35%,
    # calibrado so para PNG, recusava esse reencode LEGITIMO e deixava um
    # JPEG com extensao .webp no repo (o normalizar-capas-21x9 entao
    # registrava a capa no baseline de "legado fora de 21/9" porque nao
    # conseguia nem abrir direito). Limite agora depende do formato de
    # origem; a checagem de dimensao abaixo e' a prova real de integridade.
    eh_jpeg = head[:2] == b"\xff\xd8"
    piso = 0.10 if eh_jpeg else 0.35
    # libwebp NAO usa -q:v (qscale do encoder de video): no libwebp a opcao de
    # qualidade e' -quality (0-100). Com -q:v 90 o resultado saiu 8 KB a partir
    # de uma arte de 135 KB — reencode destrutivo que depois fazia o
    # normalizar-capas-21x9.py classificar a capa como "arte fraca" (heuristica
    # de tamanho) e trocar a arte AI por um desenho PIL.
    rc = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", path,
         "-c:v", "libwebp", "-quality", "92", "-compression_level", "4", tmp]
    ).returncode
    if rc != 0 or not os.path.exists(tmp):
        print("  AVISO: reencode WEBP falhou, mantendo o original")
        return False
    novo_bytes = os.path.getsize(tmp)
    if origem_bytes and novo_bytes < origem_bytes * piso:
        print(f"  AVISO: reencode suspeito ({origem_bytes} -> {novo_bytes} bytes, "
              f"piso {piso:.0%} p/ {'JPEG' if eh_jpeg else 'PNG/WebP'}), mantendo original")
        os.unlink(tmp)
        return False
    os.replace(tmp, path)
    print(f"  reencode WEBP real: {novo_bytes} bytes")
    return True


def generate(slug, force=True):
    brief = read_brief(slug)
    project = brief["project"]
    os.makedirs(COVERS_DIR, exist_ok=True)
    output_path = os.path.join(COVERS_DIR, f"{slug}.webp")
    prompt = build_prompt(slug, brief=brief)
    print(f"\n=== {slug} ({project}) ===")
    print(f"PROMPT: {prompt[:200]}...")
    # Workers AI nao aceita seed e ja eh nao-deterministico: cada tentativa
    # gera uma variante nova. Tentar ate TRIES variantes e so' salvar a que
    # passar no gate de pixels. Nunca salvar "a melhor das ruins" — isso era
    # o que deixava capa branca/escura no ar.
    melhor = None
    for tentativa in range(cover_gate.TRIES):
        img = _baixar_cf(prompt)
        if not img:
            continue
        tmp = output_path + f".try{tentativa}.tmp"
        try:
            if not _para_21x9_webp(img, tmp):
                continue
            normalize_to_webp(tmp)
            # Padrao do acervo e 21:9 (2100x900); sem isto a capa nova fica
            # fora do padrao e o gate de aspect do build a registra no
            # baseline de "legado fora de 21/9".
            _compose_21x9(tmp)
            m = cover_gate.medir(tmp)
            print(f"  variante {tentativa+1}/{cover_gate.TRIES}: "
                  f"{cover_gate.motivo_reprovacao(m)}")
            if cover_gate.passa(m):
                if melhor:
                    melhor_tmp, _ = melhor
                    if os.path.exists(melhor_tmp):
                        os.unlink(melhor_tmp)
                os.replace(tmp, output_path)
                print(f"OK {slug} ({os.path.getsize(output_path)} bytes)")
                return True
            if melhor is None or cover_gate.score(m) < cover_gate.score(melhor[1]):
                if melhor and os.path.exists(melhor[0]):
                    os.unlink(melhor[0])  # nao vaza .tryN.tmp do antigo melhor
                melhor = (tmp, m)
            elif os.path.exists(tmp):
                os.unlink(tmp)
        except Exception as e:
            print(f"  AVISO: falha ao processar variante ({type(e).__name__}: {e})")
            if os.path.exists(tmp):
                os.unlink(tmp)
    if melhor:
        tmp, m = melhor
        print(f"REPROVADA {slug}: nenhuma das {cover_gate.TRIES} variantes passou "
              f"no gate ({cover_gate.motivo_reprovacao(m)}); capa NAO salva")
        if os.path.exists(tmp):
            os.unlink(tmp)
    return False


if __name__ == "__main__":
    # --help/-h NAO pode gerar capa: sem este guard o script caia na lista
    # default e sobrescrevia 4 capas versionadas do acervo (medido 22/11/2026:
    # rodar "--help" reescreveu a-historia-do-estudos, a-historia-do-seguranca,
    # dogwalk-o-backup-que-mentia e lifelog-a-saga-da-animacao-de-tema).
    if any(a in ("-h", "--help") for a in sys.argv[1:]):
        print("uso: python3 scripts/regen-covers-ai.py <slug> [<slug> ...]")
        print("     (sem argumentos regenera as capas de referencia listadas abaixo)")
        print("     slugs default:", ", ".join([
            "a-historia-do-seguranca",
            "a-historia-do-estudos",
            "lifelog-a-saga-da-animacao-de-tema-o-desfecho",
            "dogwalk-o-backup-que-mentia",
        ]))
        sys.exit(0)
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if args:
        slugs = args
    else:
        slugs = [
            "a-historia-do-seguranca",
            "a-historia-do-estudos",
            "lifelog-a-saga-da-animacao-de-tema-o-desfecho",
            "dogwalk-o-backup-que-mentia",
        ]
    ok = 0
    for s in slugs:
        if generate(s):
            ok += 1
    print(f"\n{ok}/{len(slugs)} capas geradas")
