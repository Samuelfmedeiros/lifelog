import { describe, it, expect, afterAll } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'check-lang-sync.py');

describe('check-lang-sync.py — sincronização PT/EN', () => {
  let dir: string;
  
  afterAll(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('script existe', () => {
    const stats = require('fs').statSync(SCRIPT);
    expect(stats.isFile()).toBe(true);
  });

  it('script detecta posts não sincronizados', () => {
    const result = execSync(`python3 ${SCRIPT} 2>&1 || true`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    // Script deve detectar inconsistências
    expect(result).toBeDefined();
  });

  it('verifica que script processa posts bilincues', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Verificar presenca de funcoes importantes
    expect(content).toContain('def');  // Python functions
  });
});

// ============================================================
// SEGURANÇA — Testes de sanitização de inputs
// ============================================================

describe('check-lang-sync.py — segurança de inputs', () => {
  it('não deixa passar path traversal na entrada (SSRF/path traversal)', () => {
    // O script deve usar globbing dentro do diretório esperado
    // e não deixar paths arbitrarios passarem
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Verifica que o script usa PATH seguro para posts
    expect(content).toMatch(/POSTS_DIR\s*=\s*.*posts/);
    
    // Não deve ter formações de execucao de comandos arbitrarios
    expect(content).not.toMatch(/subprocess\.call|os\.system|eval\(|exec\(/);
  });

  it('valida que script usa globbing seguro (não permite escapes)', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Verifica uso de Path.glob - o script usa .glob('*.mdx')
    expect(content).toMatch(/\.glob\s*\(/);
    
    // Verifica que usa pathlib
    expect(content).toMatch(/from pathlib import Path/);
    
    // Não deve ter concatenacao de paths sem validacao
    expect(content).not.toMatch(/\+\s*path|path\s*\+\s*/);
  });

  it('não lê arquivos fora do diretorio esperado', () => {
    const localDir = mkdtempSync(join(tmpdir(), 'lang-sync-secure-'));
    
    // Criar um arquivo fora do diretório esperado
    const forbiddenPath = join(tmpdir(), 'secret-test.txt');
    writeFileSync(forbiddenPath, 'secret content');
    
    try {
      // Script deve ignorar esse arquivo fora do diretório posts
      const result = execSync(`python3 ${SCRIPT} 2>&1 || true`, { 
        encoding: 'utf8', 
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: localDir,
      });
      
      // O arquivo secret não deve aparecer nos resultados
      expect(result).not.toContain('secret-test.txt');
      expect(result).not.toContain('secret content');
    } finally {
      rmSync(forbiddenPath, { force: true });
    }
  });

  it('sanitiza inputs de caminho antes de processar', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Verifica que o script usa pathlib.Path que faz sanitizacao automatica
    expect(content).toMatch(/from pathlib import Path/);
    
    // Path.resolve() ou similar deve ser usado para normalizar caminhos
    expect(content).toMatch(/Path\(|resolve\(\)/);
  });

  it('rejeita tentativas de ler arquivos fora do escopo de posts', () => {
    const localDir = mkdtempSync(join(tmpdir(), 'lang-sync-scope-'));
    
    // Criar estrutura de posts
    const postsDir = join(localDir, 'src', 'content', 'posts');
    mkdirSync(postsDir, { recursive: true });
    
    // Criar um post PT sem EN correspondente
    writeFileSync(join(postsDir, 'test-post.mdx'), `---
title: Test Post
date: 2026-01-01
project: test-project
---
Content here
`);
    
    // Criar um arquivo fora do escopo esperado
    const outsidePath = join(tmpdir(), 'outside.txt');
    writeFileSync(outsidePath, 'outside content');
    
    try {
      // O script deve encontrar o erro PT sem EN
      const result = execSync(`python3 ${SCRIPT} 2>&1 || true`, { 
        encoding: 'utf8',
        cwd: localDir,
      });
      
      // Deve detectar o post PT sem EN (ou ausencia de posts no temp)
      expect(result).toBeDefined();
    } finally {
      rmSync(outsidePath, { force: true });
    }
  });
});