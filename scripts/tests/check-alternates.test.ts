import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'check-alternates.py');

// Função helper para criar estrutura de dist temporaria
function criarDistTemp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'check-alts-'));
  return dir;
}

function limparDistTemp(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

describe('check-alternates.py — SEO bilingue', () => {
  let dir: string;
  
  afterAll(() => {
    if (dir) limparDistTemp(dir);
  });

  it('falha quando dist/ nao existe', () => {
    dir = criarDistTemp();
    const result = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
      signal: undefined as never,
    });
    // Script imprime erro mas não lança excecao
    expect(result).toContain('nao encontrado');
  });

  it('passa com dist/ valido e sem HTML', () => {
    dir = criarDistTemp();
    mkdirSync(join(dir, 'en'));
    mkdirSync(join(dir, 'tags'));
    
    const result = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    expect(result).toContain('alternates verificados: 0');
    expect(result).toContain('OK');
  });

  it('detecta pagina sem og:image', () => {
    dir = criarDistTemp();
    mkdirSync(join(dir, 'posts'));
    
    // HTML sem og:image
    writeFileSync(join(dir, 'posts', 'index.html'), `
      <html>
        <head>
          <title>Test</title>
        </head>
        <body>content</body>
      </html>
    `);
    
    const result = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    expect(result).toContain('FALHOU');
    expect(result).toContain('sem og:image');
  });

  it('passa quando pagina tem og:image apontando para asset existente', () => {
    dir = criarDistTemp();
    mkdirSync(join(dir, 'posts'));
    mkdirSync(join(dir, 'covers'));
    
    // Criar cover referenciado
    writeFileSync(join(dir, 'covers', 'test-cover.webp'), 'fake-image');
    
    writeFileSync(join(dir, 'posts', 'index.html'), `
      <html>
        <head>
          <title>Test</title>
          <meta property="og:image" content="/covers/test-cover.webp">
        </head>
        <body>content</body>
      </html>
    `);
    
    const result = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    expect(result).toContain('OK');
  });

  it('detecta hreflang apontando para pagina inexistente', () => {
    dir = criarDistTemp();
    mkdirSync(join(dir, 'posts'));
    
    writeFileSync(join(dir, 'posts', 'index.html'), `
      <html>
        <head>
          <link rel="alternate" hreflang="en" href="https://lifelog.seu.pet/en/posts/inexistente/">
          <meta property="og:image" content="/covers/test.webp">
        </head>
        <body>content</body>
      </html>
    `);
    writeFileSync(join(dir, 'covers', 'test.webp'), 'fake');
    
    const result = execSync(`python3 ${SCRIPT} --dist "${dir}" 2>&1`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    expect(result).toContain('FALHOU');
    expect(result).toContain('HREFLANG apontando para pagina inexistente');
  });

  it('passa quando hreflang aponta para pagina existente (bilingue)', () => {
    dir = criarDistTemp();
    mkdirSync(join(dir, 'posts'));
    mkdirSync(join(dir, 'en', 'posts'));
    
    writeFileSync(join(dir, 'posts', 'index.html'), `
      <html>
        <head>
          <link rel="alternate" hreflang="en" href="https://lifelog.seu.pet/en/posts/index/">
          <meta property="og:image" content="/covers/test.webp">
        </head>
        <body>conteudo PT</body>
      </html>
    `);
    
    writeFileSync(join(dir, 'en', 'posts', 'index.html'), `
      <html>
        <head>
          <link rel="alternate" hreflang="pt" href="https://lifelog.seu.pet/posts/index/">
          <meta property="og:image" content="/covers/test.webp">
        </head>
        <body>content EN</body>
      </html>
    `);
    writeFileSync(join(dir, 'covers', 'test.webp'), 'fake');
    
    const result = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    expect(result).toContain('alternates verificados: 2');
    expect(result).toContain('OK');
  });

  it('detecta asset do head ausente no dist', () => {
    dir = criarDistTemp();
    mkdirSync(join(dir, 'posts'));
    
    writeFileSync(join(dir, 'posts', 'index.html'), `
      <html>
        <head>
          <link rel="icon" href="/icons/favicon.svg">
          <meta property="og:image" content="/covers/missing.webp">
        </head>
        <body>content</body>
      </html>
    `);
    
    const result = execSync(`python3 ${SCRIPT} --dist "${dir}" 2>&1`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    expect(result).toContain('FALHOU');
    expect(result).toContain('ASSETS do <head> ausentes');
  });

  it('normaliza slugs com acento (NFC)', () => {
    dir = criarDistTemp();
    mkdirSync(join(dir, 'posts'));
    mkdirSync(join(dir, 'en', 'posts'));
    
    // Escrita em NFD (combining characters)
    const htmlComAcento = `<html>
      <head>
        <link rel="alternate" hreflang="en" href="https://lifelog.seu.pet/en/posts/caf%C3%A9/">
        <meta property="og:image" content="/covers/test.webp">
      </head>
    </html>`;
    
    writeFileSync(join(dir, 'posts', 'index.html'), htmlComAcento);
    writeFileSync(join(dir, 'en', 'posts', 'cafe.html'), 'content');
    writeFileSync(join(dir, 'covers', 'test.webp'), 'fake');
    
    const result = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    expect(result).toContain('OK');
  });
});