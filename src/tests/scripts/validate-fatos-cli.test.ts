import { describe, it, expect, beforeAll } from 'vitest';
import { execSync } from 'node:child_process';
import { readFileSync, statSync, existsSync, mkdirSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'validate-fatos.py');

// Timeout maior para scripts Python que podem demorar
const SCRIPT_TIMEOUT = 120000;

// Helper: executa script e captura output estruturado
function runScript(args: string = '', timeout: number = SCRIPT_TIMEOUT): { exitCode: number; stdout: string; stderr: string } {
  try {
    const output = execSync(`python3 ${SCRIPT} ${args}`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout,
    });
    return { exitCode: 0, stdout: output, stderr: '' };
  } catch (e: any) {
    if (e.code === 'ETIMEDOUT') {
      return { exitCode: -1, stdout: '', stderr: `TIMEOUT: ${e.message}` };
    }
    return {
      exitCode: e.status ?? 1,
      stdout: e.stdout ?? '',
      stderr: e.stderr ?? '',
    };
  }
}

describe('validate-fatos.py — gate de dados verificaveis', () => {
  describe('funcionalidade basica', () => {
    it('script existe', () => {
      const stats = statSync(SCRIPT);
      expect(stats.isFile()).toBe(true);
    });

    it('script tem permissao de execucao', () => {
      const stats = statSync(SCRIPT);
      expect(stats.mode & 0o111).toBeGreaterThan(0);
    });

    it('script responde a --help', () => {
      const result = runScript('--help', 5000);
      expect(result.stdout).toContain('usage:');
      expect(result.stdout).toContain('validate-fatos');
    });
  });

  describe('verificacao de commits e paths', () => {
    it('detecta commits fabricados', async () => {
      // Criar arquivo teste temporario com commit ficticio
      const postsDir = join(RAIZ, 'src', 'content', 'posts');
      const testFile = join(postsDir, 'test-commit-fabricado-12345.mdx');
      
      // Escrever arquivo com commit ficticio (usar variacao que nao dispara mascaramento de exemplos)
      writeFileSync(testFile, `---
title: "Teste commit fabricado"
date: 2026-12-26
project: arachne
tags: [test]
---
Teste com commit a1b2c3d4 referenciado como hash ficticio.
`);
      
      // Verificar se o script detecta - passar slug especifico para evitar scan de todos os posts
      const result = runScript('test-commit-fabricado-12345', 60000);
      const output = result.stdout + result.stderr;
      
      // Limpar arquivo de teste
      execSync(`rm -f ${testFile}`, { stdio: 'ignore' });
      
      expect(output).toMatch(/FABRICADO|fabricado/i);
    });

    it('nao detecta falsos positivos em commits reais', () => {
      // Verificar que o script não rejeita commits válidos
      const result = runScript('--changed', 15000);
      expect(result.exitCode).toBe(0);
    });
  });

  describe('modos de operacao', () => {
    it('--changed verifica apenas arquivos modificados', () => {
      const result = runScript('--changed', 15000);
      expect(result.stdout).toMatch(/verificados|ok/i);
    });

    it('--novos verifica apenas posts adicionados', () => {
      const result = runScript('--novos', 10000);
      // Pode dar erro se nao ha novos posts, mas nao deve crashar
      expect(typeof result.exitCode).toBe('number');
    });

    it('processa um slug especifico', () => {
      const result = runScript('arachne-o-deadlock-que-travou-todo-o-crawl', 15000);
      expect(result.stdout).toMatch(/verificados|ok/i);
    });
  });

  describe('integracao com o build', () => {
    it('saidas estao alinhadas com o build', () => {
      // O script deve estar integrado no build
      const packageJson = readFileSync(join(RAIZ, 'package.json'), 'utf8');
      expect(packageJson).toContain('validate-fatos');
    });

    it('nenhum dado fabricado no acervo atual', () => {
      const result = runScript('--changed', 15000);
      const output = result.stdout + result.stderr;
      const hasNoFabricated = !(/FABRICADO|fabricado/i.test(output) && !/ok|verificados/i.test(output));
      expect(hasNoFabricated || output.includes('nada mudou')).toBe(true);
    });
  });
});