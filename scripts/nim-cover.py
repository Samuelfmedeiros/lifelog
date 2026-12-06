#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Capa via NIM flux.1-dev (fallback quando o Worker FLUX devolve 500).
Uso: python3 nim-cover.py <slug>
Gera 1024x1024, compoe 21:9 com o _compose_21x9 do proprio repo e grava webp.
"""
import base64, importlib.util, json, os, re, subprocess, sys, urllib.request

# Paths vem de ambiente com default — nada de caminho absoluto cravado no
# código (o script roda em outro checkout/container sem aviso).
REPO = os.environ.get("LIFELOG_REPO", "/home/samuel/projetos/projetos/lifelog")
ENV_FILE = os.environ.get(
    "HERMES_ENV", os.path.join(os.path.expanduser("~"), ".hermes", ".env"))
sys.path.insert(0, os.path.join(REPO, "scripts"))
import cover_brief  # noqa


def env_key(path, name):
    for line in open(path, encoding="utf-8"):
        m = re.match(rf"^{name}=(.+)$", line.strip())
        if m:
            return m.group(1).strip().strip('"').strip("'")
    return None


def meta(slug):
    p = os.path.join(REPO, "src/content/posts", slug + ".mdx")
    if not os.path.exists(p):
        p = os.path.join(REPO, "src/content/posts/en", slug + ".mdx")
    t = open(p, encoding="utf-8").read()[:4000]
    fm = t.split("---")[1]
    def g(k):
        m = re.search(rf"^{k}:\s*\"?([^\"\n]+)\"?", fm, re.M)
        return m.group(1).strip() if m else None
    return g("project") or "descobertas", g("title") or slug


def compose_21x9(path):
    """Compoe 21:9 no MESMO processo — sem shell e sem python -c aninhado.

    regen-covers-ai.py tem guard `if __name__ == "__main__"`, então importar
    o módulo não executa a CLI. O nome tem hífen: import normal não funciona,
    daí o spec_from_file_location (é a forma padrão de importar módulo com
    hífen, e aqui não passa por interpretador de comandos).
    """
    alvo = os.path.join(REPO, "scripts", "regen-covers-ai.py")
    espec = importlib.util.spec_from_file_location("regen_covers_ai", alvo)
    if espec is None or espec.loader is None:
        # falha nomeada: sem isso, module_from_spec(None) estoura com
        # AttributeError genérico e o motivo real (arquivo ausente) se perde.
        raise FileNotFoundError(f"modulo de composicao nao carregavel: {alvo}")
    mod = importlib.util.module_from_spec(espec)
    espec.loader.exec_module(mod)
    return mod._compose_21x9(path)


def main():
    slug = sys.argv[1]
    project, title = meta(slug)
    prompt = cover_brief.build_prompt(slug, project=project, title=title)
    prompt += (" Minimal flat illustration, bright light cream background, high key lighting, "
               "decisive color contrast, clean composition, absolutely no dark areas, "
               "no text, no letters, 16:9 wallpaper")
    key = env_key(ENV_FILE, "NVIDIA_API_KEY")
    if not key:
        print("ERRO: NVIDIA_API_KEY ausente")
        return 2
    payload = json.dumps({"prompt": prompt, "mode": "base", "width": 1024, "height": 1024,
                          "steps": 30}).encode()
    req = urllib.request.Request(
        "https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-dev",
        data=payload,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json",
                 "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=900) as r:
            body = json.loads(r.read().decode())
    except Exception as e:
        detail = ""
        if hasattr(e, "read"):
            try: detail = e.read().decode()[:300]
            except Exception: pass
        print("ERRO NIM:", type(e).__name__, e, detail)
        return 1
    art = body.get("artifacts") or []
    if not art:
        print("ERRO: sem artifacts", str(body)[:300])
        return 1
    img = base64.b64decode(art[0]["base64"])
    out = os.path.join(REPO, "public/covers", slug + ".webp")
    tmp = out + ".raw.png"
    open(tmp, "wb").write(img)
    # ffmpeg sem shell: era os.system com f-string (B605 HIGH, e injecao por
    # slug/path). Lista de argumentos nao passa por interpretador de comandos.
    r = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", tmp,
         "-vf", "scale=1024:1024", out + ".sq.png"],
        cwd=REPO, capture_output=True, text=True)
    if r.returncode != 0:
        print("ERRO ffmpeg:", (r.stderr or r.stdout or "")[:300])
    compose_21x9(out)
    print("OK", out, os.path.getsize(out) if os.path.exists(out) else "AUSENTE")
    for f in (tmp, out + ".sq.png"):
        if os.path.exists(f): os.remove(f)
    return 0


if __name__ == "__main__":
    sys.exit(main())