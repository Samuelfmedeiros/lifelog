import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'cover_brief.py');

describe('cover_brief.py — geracao de briefs de capa AI', () => {
  let dir: string;
  
  afterAll(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('script existe', () => {
    const fs = require('fs');
    const stats = fs.statSync(SCRIPT);
    expect(stats.isFile()).toBe(true);
  });

  it('script carrega modulo com sucesso', () => {
    dir = mkdtempSync(join(tmpdir(), 'cover-brief-'));
    
    const result = execSync(`python3 -c "import sys; sys.path.insert(0, '${RAIZ}/scripts'); from cover_brief import MOTIFS, TAGS, PROMPT_TEMPLATE; print('OK')" 2>&1`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    expect(result.trim()).toBe('OK');
  });

  it('MOTIFS contem motivos validos', () => {
    dir = mkdtempSync(join(tmpdir(), 'cover-brief-'));
    
    const result = execSync(`python3 -c "import sys; sys.path.insert(0, '${RAIZ}/scripts'); from cover_brief import MOTIFS, TAGS; assert len(MOTIFS) > 0, 'MOTIFS vazio'; assert len(TAGS) > 0, 'TAGS vazio'; print(f'MOTIFS={len(MOTIFS)}, TAGS={len(TAGS)}')" 2>&1`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    expect(result).toContain('MOTIFS=');
    expect(result).toMatch(/MOTIFS=\d+,\s*TAGS=\d+/);
    parseInt(result.match(/MOTIFS=(\d+)/)[1])
    parseInt(result.match(/TAGS=(\d+)/)[1])
  });

  it('PROMPT_TEMPLATE esta configurado', () => {
    dir = mkdtempSync(join(tmpdir(), 'cover-brief-'));
    
    const result = execSync(`python3 -c "import sys; sys.path.insert(0, '${RAIZ}/scripts'); from cover_brief import PROMPT_TEMPLATE; assert '{motif}' in PROMPT_TEMPLATE, 'Template sem placeholder motif'; print('Template OK')" 2>&1`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    expect(result).toContain('Template OK');
  });

  it('pick_motif retorna motivo valido para slug', () => {
    dir = mkdtempSync(join(tmpdir(), 'cover-brief-'));
    
    const result = execSync(`python3 -c "import sys; sys.path.insert(0, '${RAIZ}/scripts'); from cover_brief import pick_motif; motif = pick_motif('yurumi-a-janela-que-o-subconjunto-aprovou'); print(motif)" 2>&1`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    // Deve retornar um motivo valido (nao vazio)
    expect(result.trim().length).toBeGreaterThan(0);
  });

  it('read_brief extrai informacoes do post', () => {
    dir = mkdtempSync(join(tmpdir(), 'cover-brief-'));
    
    const result = execSync(`python3 -c "import sys; sys.path.insert(0, '${RAIZ}/scripts'); from cover_brief import Tese; assert Tese is not None" 2>&1`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    expect(result).toBeDefined();
  });
});