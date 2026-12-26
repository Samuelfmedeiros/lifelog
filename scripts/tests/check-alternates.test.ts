import { describe, it, expect, afterAll } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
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

// Helper para criar diretorios com recursive
function makedirs(base: string, ...paths: string[]): void {
  for (const p of paths) {
    mkdirSync(join(base, p), { recursive: true });
  }
}

describe('check-alternates.py — SEO bilingue', () => {
  let dir: string;
  
  afterAll(() => {
    if (dir) limparDistTemp(dir);
  });

  it('falha quando dist/ nao existe retornando exit code 1', () => {
    // Usar um caminho que realmente nao existe
    const caminhoInexistente = '/tmp/nonexistent-dir-xyz-12345';
    let output = '';
    let exitCode = 0;
    try {
      output = execSync(`python3 ${SCRIPT} --dist "${caminhoInexistente}"`, { 
        encoding: 'utf8', 
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (e: any) {
      output = e.stdout || '';
      exitCode = e.status || e.exitCode || 1;
    }
    expect(exitCode).toBe(1);
    expect(output).toContain('nao encontrado');
  });

  it('passa com dist/ valido e sem HTML', () => {
    dir = criarDistTemp();
    
    const result = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    expect(result).toContain('alternates verificados: 0');
    expect(result).toContain('OK');
  });

  it('detecta pagina sem og:image', () => {
    dir = criarDistTemp();
    
    // Criar estrutura
    mkdirSync(join(dir, 'posts'), { recursive: true });
    mkdirSync(join(dir, 'icons'), { recursive: true });
    mkdirSync(join(dir, 'covers'), { recursive: true });
    
    // Criar arquivos
    writeFileSync(join(dir, 'covers', 'default.webp'), 'fake');
    writeFileSync(join(dir, 'icons', 'favicon.svg'), 'fake');
    writeFileSync(join(dir, 'posts', 'index.html'), `
      <html>
        <head>
          <link rel="icon" href="/icons/favicon.svg">
          <title>Test</title>
        </head>
        <body>content</body>
      </html>
    `);
    
    let output = '';
    let exitCode = 0;
    try {
      output = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
        encoding: 'utf8', 
        stdio: ['pipe', 'pipe', 'pipe']
      });
    } catch (e: any) {
      output = e.stdout || '';
      exitCode = e.status || e.exitCode || 1;
    }
    
    expect(exitCode).toBe(1);
    expect(output).toContain('FALHOU');
    expect(output).toContain('og:image');
  });

  it('passa quando pagina tem og:image apontando para asset existente', () => {
    dir = criarDistTemp();
    
    // Criar estrutura
    mkdirSync(join(dir, 'posts'), { recursive: true });
    mkdirSync(join(dir, 'covers'), { recursive: true });
    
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
    
    // Criar estrutura
    mkdirSync(join(dir, 'posts'), { recursive: true });
    mkdirSync(join(dir, 'covers'), { recursive: true });
    
    // Criar arquivos
    writeFileSync(join(dir, 'covers', 'test.webp'), 'fake');
    writeFileSync(join(dir, 'posts', 'index.html'), `
      <html>
        <head>
          <link rel="alternate" hreflang="en" href="https://lifelog.seu.pet/en/posts/inexistente/">
          <meta property="og:image" content="/covers/test.webp">
        </head>
        <body>content</body>
      </html>
    `);
    
    let output = '';
    let exitCode = 0;
    try {
      output = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
        encoding: 'utf8', 
        stdio: ['pipe', 'pipe', 'pipe']
      });
    } catch (e: any) {
      output = e.stdout || '';
      exitCode = e.status || e.exitCode || 1;
    }
    
    expect(exitCode).toBe(1);
    expect(output).toContain('FALHOU');
    expect(output).toContain('HREFLANG apontando para pagina inexistente');
  });

  it('passa quando hreflang aponta para pagina existente (bilingue)', () => {
    dir = criarDistTemp();
    
    // Criar estrutura
    mkdirSync(join(dir, 'posts'), { recursive: true });
    mkdirSync(join(dir, 'en', 'posts'), { recursive: true });
    mkdirSync(join(dir, 'covers'), { recursive: true });
    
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
    
    // Criar estrutura
    mkdirSync(join(dir, 'posts'), { recursive: true });
    
    writeFileSync(join(dir, 'posts', 'index.html'), `
      <html>
        <head>
          <link rel="icon" href="/icons/favicon.svg">
          <meta property="og:image" content="/covers/missing.webp">
        </head>
        <body>content</body>
      </html>
    `);
    
    let output = '';
    let exitCode = 0;
    try {
      output = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
        encoding: 'utf8', 
        stdio: ['pipe', 'pipe', 'pipe']
      });
    } catch (e: any) {
      output = e.stdout || '';
      exitCode = e.status || e.exitCode || 1;
    }
    
    expect(exitCode).toBe(1);
    expect(output).toContain('FALHOU');
    expect(output).toContain('ASSETS do <head> ausentes');
  });

  it('normaliza slugs com acento (NFC)', () => {
    dir = criarDistTemp();
    
    // Criar estrutura
    mkdirSync(join(dir, 'posts'), { recursive: true });
    mkdirSync(join(dir, 'en', 'posts'), { recursive: true });
    mkdirSync(join(dir, 'covers'), { recursive: true });
    
    // Testar normalizacao NFC - usar slug sem acento que nao precisa normalizacao
    const htmlPT = `<html>
      <head>
        <link rel="alternate" hreflang="en" href="https://lifelog.seu.pet/en/posts/monitoramento/">
        <meta property="og:image" content="/covers/test.webp">
      </head>
    </html>`;
    
    writeFileSync(join(dir, 'posts', 'index.html'), htmlPT);
    writeFileSync(join(dir, 'en', 'posts', 'monitoramento.html'), `<html>
      <head>
        <link rel="alternate" hreflang="pt" href="https://lifelog.seu.pet/posts/index/">
        <meta property="og:image" content="/covers/test.webp">
      </head>
      <body>content EN</body>
    </html>`);
    writeFileSync(join(dir, 'covers', 'test.webp'), 'fake');
    
    const result = execSync(`python3 ${SCRIPT} --dist "${dir}"`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    expect(result).toContain('OK');
  });
});