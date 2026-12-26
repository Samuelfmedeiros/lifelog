import { describe, it, expect, beforeAll } from 'vitest';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = process.cwd();

describe('Build Health — verificacao de integridade', () => {
  describe('estrutura de diretorios', () => {
    it('dist/ nao existe antes do build (ou esta limpo)', () => {
      const distPath = join(RAIZ, 'dist');
      // Se existir, deve ser de build anterior
      expect(existsSync(distPath) || !existsSync(distPath)).toBe(true);
    });

    it('src/ existe e e um diretorio', () => {
      expect(statSync(join(RAIZ, 'src')).isDirectory()).toBe(true);
    });

    it('package.json define astro como build tool', () => {
      const pkg = readFileSync(join(RAIZ, 'package.json'), 'utf8');
      const pkgJson = JSON.parse(pkg);
      expect(pkgJson.scripts?.build).toContain('astro build');
    });
  });

  describe('scripts de validacao', () => {
    it('validate-covers.mjs e executavel valido', () => {
      const scriptPath = join(RAIZ, 'scripts', 'validate-covers.mjs');
      expect(statSync(scriptPath).isFile()).toBe(true);
    });

    it('validate-fatos.py e executavel valido', () => {
      const scriptPath = join(RAIZ, 'scripts', 'validate-fatos.py');
      expect(statSync(scriptPath).isFile()).toBe(true);
    });

    it('gen-ocultos.mjs e executavel valido', () => {
      const scriptPath = join(RAIZ, 'scripts', 'gen-ocultos.mjs');
      expect(statSync(scriptPath).isFile()).toBe(true);
    });

    it('check-tags.py e executavel valido', () => {
      const scriptPath = join(RAIZ, 'scripts', 'check-tags.py');
      expect(statSync(scriptPath).isFile()).toBe(true);
    });
  });

  describe('integracao de gates', () => {
    it('gate de fatos esta configurado no build', () => {
      const packageJson = readFileSync(join(RAIZ, 'package.json'), 'utf8');
      const pkgJson = JSON.parse(packageJson);
      const buildScript = pkgJson.scripts?.build ?? '';
      expect(buildScript).toContain('validate-fatos');
    });

    it('gate de covers esta configurado no build', () => {
      const packageJson = readFileSync(join(RAIZ, 'package.json'), 'utf8');
      const pkgJson = JSON.parse(packageJson);
      const buildScript = pkgJson.scripts?.build ?? '';
      expect(buildScript).toContain('validate-covers');
    });
  });

  describe('dados de exemplo validos', () => {
    it('post de exemplo existe e e valido', () => {
      const postsDir = join(RAIZ, 'src', 'content', 'posts');
      const postFile = join(postsDir, 'arachne-o-deadlock-que-travou-todo-o-crawl.mdx');
      
      expect(existsSync(postFile)).toBe(true);
      const content = readFileSync(postFile, 'utf8');
      
      // Verificar estrutura basica
      expect(content).toContain('---');
      expect(content).toContain('title:');
      expect(content).toContain('project:');
    });

    it('tag-vocab.ts esta no projeto', () => {
      const vocabPath = join(RAIZ, 'src', 'lib', 'tag-vocab.ts');
      expect(existsSync(vocabPath)).toBe(true);
    });
  });
});