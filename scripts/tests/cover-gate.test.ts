import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'cover_gate.py');

describe('cover_gate.py — validacao de capas 21:9', () => {
  let testDir: string;

  beforeAll(() => {
    testDir = mkdtempSync(join(tmpdir(), 'cover-gate-'));
  });

  afterAll(() => {
    if (testDir) rmSync(testDir, { recursive: true, force: true });
  });

  it('script existe', () => {
    const stats = require('fs').statSync(SCRIPT);
    expect(stats.isFile()).toBe(true);
  });

  it('script define constantes de validacao corretas', () => {
    const content = readFileSync(SCRIPT, 'utf8');

    // Verificar constantes de validacao
    expect(content).toContain('BRIGHTNESS_MIN = 80.0');
    expect(content).toContain('WHITE_MAX = 1.0');
    expect(content).toContain('BORDER_MIN = 120');
    expect(content).toContain('DIMS = (2100, 900)');
  });

  it('script possui funcoes de medicao de brilho', () => {
    const content = readFileSync(SCRIPT, 'utf8');

    expect(content).toContain('def medir');
    expect(content).toContain('def passa');
    expect(content).toContain('def score');
    expect(content).toContain('def motivo_reprovacao');
  });

  it('script tem modulo PIL para processamento de imagem', () => {
    const content = readFileSync(SCRIPT, 'utf8');

    expect(content).toContain('from PIL import Image');
  });

  it('script define TRIES com variavel de ambiente', () => {
    const content = readFileSync(SCRIPT, 'utf8');

    expect(content).toContain('LIFELOG_COVER_TRIES');
    expect(content).toMatch(/TRIES\s*=/);
  });

  it('script pode ser importado como modulo Python', () => {
    // Testar se o script pode ser carregado como modulo
    const result = execSync(`python3 -c "import sys; sys.path.insert(0, '${RAIZ}/scripts'); import cover_gate; print('medir:', callable(cover_gate.medir)); print('passa:', callable(cover_gate.passa)); print('score:', callable(cover_gate.score)); print('motivo_reprovacao:', callable(cover_gate.motivo_reprovacao))"`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    expect(result).toContain('medir: True');
    expect(result).toContain('passa: True');
    expect(result).toContain('score: True');
    expect(result).toContain('motivo_reprovacao: True');
  });

  it('exporta constantes para uso externo', () => {
    const result = execSync(`python3 -c "from scripts.cover_gate import DIMS, BRIGHTNESS_MIN, WHITE_MAX, BORDER_MIN; print('DIMS:', DIMS); print('BRIGHTNESS_MIN:', BRIGHTNESS_MIN)"`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    expect(result).toContain('(2100, 900)');
    expect(result).toContain('80.0');
  });
});

// Helper para ler arquivo
function readFileSync(path: string, encoding: string = 'utf8'): string {
  return require('fs').readFileSync(path, { encoding });
}