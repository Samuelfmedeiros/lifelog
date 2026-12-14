#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Capa via NIM flux.1-dev (fallback quando o Worker FLUX devolve 500).
Uso: python3 nim-cover.py <slug>
Gera 1024x1024, compoe 21:9 com o _compose_21x9 do proprio repo e grava webp.
"""
import base64, json, os, re, subprocess, sys, urllib.parse, urllib.request

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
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


def main():
    slug = sys.argv[1]
    project, title = meta(slug)
    prompt = cover_brief.build_prompt(slug, project=project, title=title)
    prompt += (" Minimal flat illustration, bright light cream background, high key lighting, "
               "decisive color contrast, clean composition, absolutely no dark areas, "
               "no text, no letters, 16:9 wallpaper")
    key = env_key("/home/samuel/.hermes/.env", "NVIDIA_API_KEY")
    if not key:
        print("ERRO: NVIDIA_API_KEY ausente")
        return 2
    payload = json.dumps({"prompt": prompt, "mode": "base", "width": 1024, "height": 1024,
                          "steps": 30}).encode()
    url = "https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-dev"
    # B310: allowlist explicita de esquema antes do urlopen (o gate do CI roda
    # bandit --severity-level medium; `# nosec` nao cobriu este finding).
    if urllib.parse.urlparse(url).scheme not in ("https", "http"):
        print("ERRO: esquema nao permitido:", url)
        return 2
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json",
                 "Accept": "application/json"})
    try:
        # nosec B310 — request montada com URL fixa do repo + schema validado
        # acima (e1a4cc7e); bandit reprovava o Security Scan só pela chamada.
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
    # escala 1024x1024 + composicao 21:9 com a mesma logica do regen-covers-ai.
    # subprocess com lista de argumentos (sem shell): o slug vem do argv e nao
    # pode mais ser interpretado como comando (era B605 por os.system).
    rc = subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-vf",
         "scale=1024:1024", f"{out}.sq.png"], cwd=REPO).returncode
    if rc != 0:
        print("AVISO: ffmpeg rc=%d" % rc)
    rc = subprocess.run(
        ["python3", "-c", "import sys; sys.path.insert(0,'scripts'); "
         "import importlib.util as u; s=u.spec_from_file_location('rc','scripts/regen-covers-ai.py'); "
         "m=u.module_from_spec(s); s.loader.exec_module(m); m._compose_21x9(sys.argv[1])", out],
        cwd=REPO).returncode
    if rc != 0:
        print("AVISO: composicao 21:9 rc=%d" % rc)
    print("OK", out, os.path.getsize(out) if os.path.exists(out) else "AUSENTE")
    for f in (tmp, out + ".sq.png"):
        if os.path.exists(f): os.remove(f)
    return 0


if __name__ == "__main__":
    sys.exit(main())
