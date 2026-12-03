#!/usr/bin/env python3
"""Adiciona lang: en aos arquivos em src/content/posts/en/ que não têm o campo."""
import re
from pathlib import Path

def fix_lang_en(filepath):
    """Adiciona lang: en ao frontmatter se não existir."""
    content = filepath.read_text(encoding='utf-8')
    
    # Verifica se já tem lang declarado
    if re.search(r'^lang:\s*(pt|en)', content, re.MULTILINE):
        return False
    
    # Procura o fechamento do frontmatter ---
    # Adiciona lang: en antes do último ---
    pattern = r'^---\n(.*?)\n---'
    match = re.search(pattern, content, re.DOTALL)
    if match:
        frontmatter = match.group(1)
        # Adiciona lang: en ao final do frontmatter
        new_frontmatter = frontmatter.rstrip() + '\nlang: en\n'
        new_content = content.replace(match.group(0), f'---\n{new_frontmatter}---', 1)
        filepath.write_text(new_content, encoding='utf-8')
        return True
    return False

if __name__ == '__main__':
    base_path = Path(__file__).parent
    post_en_path = base_path / 'src' / 'content' / 'posts' / 'en'
    
    files_fixed = 0
    for filepath in post_en_path.glob('*.mdx'):
        if fix_lang_en(filepath):
            files_fixed += 1
            print(f'Corrigido: {filepath.name}')
    
    print(f'\nTotal: {files_fixed} arquivos corrigidos')