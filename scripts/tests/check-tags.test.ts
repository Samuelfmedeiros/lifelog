import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'check-tags.py');
const TAG_VOCAB = join(RAIZ, 'src', 'lib', 'tag-vocab.ts');

// Função helper para criar estrutura de posts temporaria
function criarEstruturaTemp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'check-tags-'));
  const postsPt = join(dir, 'src', 'content', 'posts');
  const postsEn = join(dir, 'src', 'content', 'posts', 'en');
  mkdirSync(join(dir, 'src', 'lib'), { recursive: true });
  mkdirSync(postsPt, { recursive: true });
  mkdirSync(postsEn, { recursive: true });
  return dir;
}

function limparTemp(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

describe('check-tags.py — vogador de tags', () => {
  let dir: string;
  
  afterAll(() => {
    if (dir) limparTemp(dir);
  });

  it('falha quando vocab nao existe', () => {
    dir = criarEstruturaTemp();
    const result = execSync(`python3 ${SCRIPT}`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: dir,
    });
    expect(result).toContain('FATAL: vocab parse falhou');
  });

  it('detecta tag fora do vocab', () => {
    dir = criarEstruturaTemp();
    
    // Copia vocab e cria post com tag invalida
    const fs = require('fs');
    const vocabContent = `// Vocab mock\ntag: { slug: 'tatu' }\nTAG_ALIASES = {}\n`;
    fs.writeFileSync(join(dir, 'src', 'lib', 'tag-vocab.ts'), vocabContent);
    
    // Post com tag invalida
    writeFileSync(join(dir, 'src', 'content', 'posts', 'test.mdx'), `---
title: Test
project: tatu
tags: [tag-invalida]
---
conteudo
`);
    
    const result = execSync(`python3 ${SCRIPT}`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: dir,
    });
    
    expect(result).toContain('E1');
    expect(result).toContain('tag fora do vocab');
  });

  it('detecta tag do projeto ausente', () => {
    dir = criarEstruturaTemp();
    const fs = require('fs');
    
    const vocabContent = `tag: { slug: 'tatu' }\nTAG_ALIASES = {}\n`;
    fs.writeFileSync(join(dir, 'src', 'lib', 'tag-vocab.ts'), vocabContent);
    
    // Post sem tag do projeto
    writeFileSync(join(dir, 'src', 'content', 'posts', 'test.mdx'), `---
title: Test
project: tatu
tags: []
---
conteudo
`);
    
    const result = execSync(`python3 ${SCRIPT}`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: dir,
    });
    
    expect(result).toContain('E2');
    expect(result).toContain('tag do projeto ausente');
  });

  it('detecta tags multi-line (block YAML)', () => {
    dir = criarEstruturaTemp();
    const fs = require('fs');
    
    const vocabContent = `tag: { slug: 'tatu' }\nTAG_ALIASES = {}\n`;
    fs.writeFileSync(join(dir, 'src', 'lib', 'tag-vocab.ts'), vocabContent);
    
    // Post com tags em block YAML
    writeFileSync(join(dir, 'src', 'content', 'posts', 'test.mdx'), `---
title: Test
project: tatu
tags:
  - tatu
  - teste
---
conteudo
`);
    
    const result = execSync(`python3 ${SCRIPT}`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: dir,
    });
    
    expect(result).toContain('E4');
  });

  it('detecta PT/EN divergentes', () => {
    dir = criarEstruturaTemp();
    const fs = require('fs');
    
    const vocabContent = `tag: { slug: 'tatu' }\nTAG_ALIASES = {}\n`;
    fs.writeFileSync(join(dir, 'src', 'lib', 'tag-vocab.ts'), vocabContent);
    
    // Post PT
    writeFileSync(join(dir, 'src', 'content', 'posts', 'test.mdx'), `---
title: Teste PT
project: tatu
tags: [tatu, teste-PT]
---
conteudo
`);
    
    // Post EN com tags diferentes
    writeFileSync(join(dir, 'src', 'content', 'posts', 'en', 'test.mdx'), `---
title: Test EN
project: tatu
tags: [tatu, teste-EN]
---
conteudo
`);
    
    const result = execSync(`python3 ${SCRIPT}`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: dir,
    });
    
    expect(result).toContain('E3');
    expect(result).toContain('PT=');
    expect(result).toContain('EN=');
  });

  it('passa com tags validas bilingues', () => {
    dir = criarEstruturaTemp();
    const fs = require('fs');
    
    const vocabContent = `tag: { slug: 'tatu' }\nTAG_ALIASES = {}\n`;
    fs.writeFileSync(join(dir, 'src', 'lib', 'tag-vocab.ts'), vocabContent);
    
    // Post PT
    writeFileSync(join(dir, 'src', 'content', 'posts', 'test.mdx'), `---
title: Teste PT
project: tatu
tags: [tatu, teste]
---
conteudo
`);
    
    // Post EN com mesmas tags
    writeFileSync(join(dir, 'src', 'content', 'posts', 'en', 'test.mdx'), `---
title: Test EN
project: tatu
tags: [tatu, teste]
---
conteudo
`);
    
    const result = execSync(`python3 ${SCRIPT}`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: dir,
    });
    
    expect(result).toContain('OK');
    expect(result).not.toContain('E1');
    expect(result).not.toContain('E2');
    expect(result).not.toContain('E3');
  });

  it('--fix corrige tags faltando o projeto', () => {
    dir = criarEstruturaTemp();
    const fs = require('fs');
    
    const vocabContent = `tag: { slug: 'tatu' }\nTAG_ALIASES = {}\n`;
    fs.writeFileSync(join(dir, 'src', 'lib', 'tag-vocab.ts'), vocabContent);
    
    // Post sem tag do projeto
    writeFileSync(join(dir, 'src', 'content', 'posts', 'test.mdx'), `---
title: Test
project: tatu
tags: []
---
conteudo
`);
    
    const result = execSync(`python3 ${SCRIPT} --fix`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: dir,
    });
    
    expect(result).toContain('FIX:');
    expect(result).toContain('frontmatters reescritos');
  });
});