#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""test_check_alternates.py — tests para o guardião de SEO bilingue."""

import os
import sys
import tempfile
import shutil
from pathlib import Path

# Importar a funcao principal do script
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
import importlib.util
spec = importlib.util.spec_from_file_location("check_alternates", ROOT / "scripts" / "check-alternates.py")
check_alternates_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_alternates_module)


class TestCheckAlternates:
    """Tests para o script check-alternates.py"""

    def setup_method(self):
        """Criar diretorio temporario para cada teste."""
        self.temp_dir = tempfile.mkdtemp()

    def teardown_method(self):
        """Limpar diretorio temporario."""
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_falha_quando_dist_nao_existe(self, monkeypatch):
        """Script deve falhar (rc=1) quando o diretorio dist nao existe.

        28/12/2026 (#5023): o teste lia `main.__wrapped__` (atributo que nao
        existe -> AttributeError) e chamava main() sem argv, entao nunca
        exercitava o contrato. Agora patched argv aponta para um caminho
        inexistente e o rc=1 e verificado de verdade. Ficava mascarado porque
        a colecao morria antes em test_regen_covers_cf.py (sys.exit no
        top-level), defeito anterior em a782f70b.
        """
        monkeypatch.setattr(
            sys, "argv", ["check-alternates.py", "--dist", "/caminho/que/nao/existe"]
        )
        assert check_alternates_module.main() == 1  # rc 1 quando dist nao existe

    def test_strip_origin_remove_url_ignorando_host(self):
        """strip_origin deve remover qualquer origem da URL."""
        url1 = "https://lifelog.seu.pet/posts/teste/"
        url2 = "http://localhost:3000/en/posts/teste/"
        url3 = "https://example.com/some/path"
        
        result1 = check_alternates_module.strip_origin(url1)
        result2 = check_alternates_module.strip_origin(url2)
        result3 = check_alternates_module.strip_origin(url3)
        
        assert result1 == "/posts/teste/"
        assert result2 == "/en/posts/teste/"
        assert result3 == "/some/path"

    def test_norm_normaliza_unicode(self):
        """norm deve normalizar URLs codificadas com NFC."""
        # Url codificada com acento
        result = check_alternates_module.norm("/posts/caf%C3%A9/")
        assert "cafe" in result.lower() or "café" in result.lower()

    def test_route_exists_index_root(self):
        """route_exists deve encontrar index.html na raiz."""
        # Criar index.html na raiz do temp
        Path(self.temp_dir, "index.html").write_text("<html></html>")
        
        result = check_alternates_module.route_exists(self.temp_dir, "")
        assert result is True

    def test_route_exists_subdirectorio(self):
        """route_exists deve encontrar paginas em subdiretorios."""
        # Estrutura: posts/teste/index.html
        posts_dir = Path(self.temp_dir, "posts", "teste")
        posts_dir.mkdir(parents=True)
        (posts_dir / "index.html").write_text("<html></html>")
        
        result = check_alternates_module.route_exists(self.temp_dir, "/posts/teste/")
        assert result is True

    def test_head_asset_regex_encontra_links(self):
        """ALERT_RE deve encontrar tags alternate HREFLANG."""
        import re
        html = '''<link rel="alternate" hreflang="en" href="https://lifelog.seu.pet/en/posts/test/">'''
        matches = check_alternates_module.ALERT_RE.findall(html)
        assert len(matches) == 1
        assert matches[0] == ("en", "https://lifelog.seu.pet/en/posts/test/")

    def test_og_image_regex_encontra_metatags(self):
        """OG_IMAGE_RE deve encontrar metatags og:image."""
        import re
        html = '''<meta property="og:image" content="/covers/test.webp">'''
        matches = check_alternates_module.OG_IMAGE_RE.findall(html)
        assert len(matches) == 1
        assert matches[0] == "/covers/test.webp"