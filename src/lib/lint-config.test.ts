import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Contrato do lint — nasce do achado da rodada 2 (06/12/2026).
//
// O `pnpm lint` do CI (deploy.yml, step "SAST — Lint estático") estava rc=1
// no HEAD por um erro que não era de produto: o bloco de testes unitários do
// eslint.config.js omitia a regra de no-unused-vars que o bloco e2e já tinha,
// então o parâmetro `_payload` do mock tipado de liberar.test.ts — exigido
// para `calls[0][0]` compilar (TS2493) — virava ERROR e derrubava o lint
// inteiro (1 erro / 31 avisos, teto do CI: 50 avisos).
//
// Estes guardas são estáticos (leem arquivo, sem spawn do eslint — o spawn
// custaria ~20s por rodada para afirmar o que o arquivo já diz) e seguem o
// mesmo padrão de scripts/test_coleta.py, que guarda o pytest.ini.
const RAIZ = fileURLToPath(new URL('../..', import.meta.url));

function ler(rel: string) {
  return readFileSync(`${RAIZ}/${rel}`, 'utf8');
}

describe('eslint.config.js — contrato do bloco de testes unitarios', () => {
  it('cobre src/**/*.test.* (sem o glob as regras nao valem pra suíte)', () => {
    const cfg = ler('eslint.config.js');
    expect(cfg).toMatch(/files:\s*\['src\/\*\*\/\*\.test\.\{ts,tsx,js\}'\]/);
  });

  it('no-unused-vars ignora prefixo _ (regressao do lint rc=1)', () => {
    const cfg = ler('eslint.config.js');
    // a regra tem de existir DENTRO do bloco de teste unitario
    const bloco = cfg.slice(
      cfg.indexOf("files: ['src/**/*.test.{ts,tsx,js}']"),
      cfg.indexOf("files: ['e2e/**/*.cjs']")
    );
    expect(bloco).toContain("'@typescript-eslint/no-unused-vars'");
    expect(bloco).toMatch(/argsIgnorePattern:\s*'\^_'/);
    expect(bloco).toMatch(/varsIgnorePattern:\s*'\^_'/);
  });
});

describe('package.json — script de lint', () => {
  it('mantem teto de avisos (warning nao pode crescer sem limite)', () => {
    const pkg = JSON.parse(ler('package.json'));
    const lint: string = pkg.scripts?.lint ?? '';
    expect(lint).toContain('eslint');
    const teto = lint.match(/--max-warnings\s+(\d+)/);
    expect(teto, 'lint sem --max-warnings: aviso acumula sem parar o CI').not.toBeNull();
    expect(Number(teto![1])).toBeLessThanOrEqual(50);
  });
});