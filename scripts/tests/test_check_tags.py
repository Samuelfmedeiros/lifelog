#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""test_check_tags.py — tests para o guardião de tags."""

import os
import sys
import tempfile
import shutil
from pathlib import Path

# Importar a funcao principal do script
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
import importlib.util
spec = importlib.util.spec_from_file_location("check_tags", ROOT / "scripts" / "check-tags.py")
check_tags_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_tags_module)


class TestCheckTags:
    """Tests para o script check-tags.py"""

    def setup_method(self):
        """Criar diretorio temporario para cada teste."""
        self.temp_dir = tempfile.mkdtemp()

    def teardown_method(self):
        """Limpar diretorio temporario."""
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_norm_normaliza_tags(self):
        """norm deve normalizar nomes de tags."""
        # Testar normalizacao
        result1 = check_tags_module.norm("  Tag-Normalizada  ")
        result2 = check_tags_module.norm("Tag_Normalizada")
        result3 = check_tags_module.norm("TAG  NORMALIZADA")
        
        assert result1 == "tag-normalizada"
        assert result2 == "tag-normalizada"
        assert result3 == "tag-normalizada"

    def test_canonical_mapeia_para_slug(self):
        """canonical deve mapear tag para slug valido no vocab."""
        slugs = {"tatu", "dogwalk", "portifolio"}
        aliases = {"twtr": "tatu", "dog": "dogwalk"}
        
        result1 = check_tags_module.canonical("tatu", slugs, aliases)
        result2 = check_tags_module.canonical("TWTR", slugs, aliases)
        result3 = check_tags_module.canonical("tag-inexistente", slugs, aliases)
        
        assert result1 == "tatu"
        assert result2 == "tatu"  # alias
        assert result3 is None  # tag fora do vocab

    def test_parse_post_extrai_tags_validos(self):
        """parse_post deve extrair tags da linha simple tags: [a, b]."""
        # Criar arquivo de teste
        content = """---
title: Teste
project: tatu
tags: [tag1, tag2, tag3]
---
conteudo
"""
        test_file = Path(self.temp_dir, "test.mdx")
        test_file.write_text(content)
        
        result = check_tags_module.parse_post(test_file)
        
        assert result is not None
        assert result["tags"] == ["tag1", "tag2", "tag3"]
        assert result["project"] == "tatu"

    def test_parse_post_detecta_block_tags(self):
        """parse_post deve detectar tags em block YAML."""
        content = """---
title: Teste
project: tatu
tags:
  - tag1
  - tag2
---
conteudo
"""
        test_file = Path(self.temp_dir, "test.mdx")
        test_file.write_text(content)
        
        result = check_tags_module.parse_post(test_file)
        
        assert result is not None
        assert result["block_tags"] is True

    def test_fm_replace_tags_adiciona_tag(self):
        """fm_replace_tags deve substituir a linha de tags preservando CRLF."""
        post = {
            "raw": "tags: [old]\r\nother: value\r\n",
            "fm": "tags: [old]\nother: value",
            "tags": ["old"],
            "block_tags": False,
            "project": None
        }
        
        result = check_tags_module.fm_replace_tags(post, ["new1", "new2"])
        
        assert "tags: [new1, new2]" in result
        # Verificar que CRLF e preservado
        assert "\r" in result

    def test_fm_append_tag_adiciona_no_final(self):
        """fm_append_tag deve adicionar tag ao final da lista existente."""
        post = {
            "raw": "tags: [tag1]\r\n---\r\nconteudo",
            "fm": "tags: [tag1]\n---",
            "tags": ["tag1"],
            "block_tags": False,
            "project": None
        }
        
        result = check_tags_module.fm_append_tag(post, "tag2")
        
        assert "tag1" in result
        assert "tag2" in result

    def test_fm_append_tag_nao_duplica(self):
        """fm_append_tag nao deve duplicar tag ja existente."""
        post = {
            "raw": "tags: [tag1]\r\n---\r\nconteudo",
            "fm": "tags: [tag1]\n---",
            "tags": ["tag1"],
            "block_tags": False,
            "project": None
        }
        
        result = check_tags_module.fm_append_tag(post, "tag1")
        
        # Deve ter apenas uma tag1
        assert result.count("tag1") == 1