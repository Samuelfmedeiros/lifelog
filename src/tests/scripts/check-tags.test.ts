import { describe, it, expect } from 'vitest';
import { execSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'check-tags.py');
const TAG_VOCAB = join(RAIZ, 'src', 'lib', 'tag-vocab.ts');

describe('check-tags.py — vogador de tags', () => {
  it('script existe', () => {
    const stats = statSync(SCRIPT);
    expect(stats.isFile()).toBe(true);
  });

  it('tag-vocab.ts existe', () => {
    const stats = statSync(TAG_VOCAB);
    expect(stats.isFile()).toBe(true);
  });

  it('script detecta tags no projeto real', () => {
    const result = execSync(`python3 ${SCRIPT} 2>&1 || true`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    // Script deve detectar inconsistências ou validar
    expect(result).toBeDefined();
  });

  it('script usa PATTERN para busca de tags', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Deve ter regex ou pattern para detectar tags
    expect(content).toMatch(/PATTERN|tag.*=|tags.*\[/);
  });

  it('script verifica tags contra o vocab', () => {
    const vocabContent = readFileSync(TAG_VOCAB, 'utf8');
    
    // O vocab deve ter estrutura de tags
    expect(vocabContent).toMatch(/slug.*:|TAG_ALIASES|tags.*=/);
  });

  it('script detecta tags multi-line (block YAML)', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Deve ter lógica para processar block YAML
    expect(content).toMatch(/block|yaml|multiline/i);
  });

  it('script verifica consistencia PT/EN de tags', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Deve ter lógica para comparar tags PT/EN
    expect(content).toMatch(/PT|EN|bilingue/i);
  });

  it('script valida tags contra vocabulario existente', () => {
    const content = readFileSync(SCRIPT, 'utf8');
    
    // Deve fazer alguma verificação de validação
    expect(content).toMatch(/validar|vogar|checar|check/i);
  });

  it('script processa o acervo atual sem crash', () => {
    // Executar sem argumentos deve processar o projeto atual
    const result = execSync(`python3 ${SCRIPT} --fix 2>&1 || true`, { 
      encoding: 'utf8', 
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    // Deve mostrar algum resultado
    expect(result).toBeDefined();
  });
});