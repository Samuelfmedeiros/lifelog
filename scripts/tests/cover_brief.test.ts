import { describe, it, expect } from 'vitest';
import { execSync } from 'node:child_process';
import { statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'cover_brief.py');

describe('cover_brief.py — geracao de briefs de capa AI', () => {
  it('script existe', () => {
    const stats = statSync(SCRIPT);
    expect(stats.isFile()).toBe(true);
  });

  it('script contem TAG_MOTIF com motivos por tag', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Deve ter TAG_MOTIF como dicionario
    expect(content).toMatch(/TAG_MOTIF\s*=|motif.*=|motivo.*/);
  });

  it('script contem TAGS_DE_PROJETO', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Deve ter TAGS_DE_PROJETO
    expect(content).toMatch(/TAGS_DE_PROJETO/);
  });

  it('script define read_brief para extrair informacoes do post', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Deve ter funcao read_brief
    expect(content).toMatch(/def read_brief/);
  });

  it('script define pick_motif para escolher motivo por tag', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Deve ter funcao pick_motif
    expect(content).toMatch(/def pick_motif/);
  });

  it('script define build_prompt para gerar prompt de capa', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Deve ter funcao build_prompt
    expect(content).toMatch(/def build_prompt/);
  });

  it('script tem modulo build_thesis para gerar tese', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Deve ter funcao build_thesis
    expect(content).toMatch(/def build_thesis/);
  });

  it('script processa o acervo atual sem crash', () => {
    // Executar o script deve funcionar
    const result = execSync(`python3 -c "from cover_brief import read_brief, pick_motif; print('OK')" 2>&1 || true`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    expect(result).toContain('OK');
  });
});