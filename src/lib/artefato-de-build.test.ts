import { describe, it, expect, afterAll } from 'vitest';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

// Contrato do artefato de build — nasce do gap da rodada 2 (06/12/2026).
//
// O runner media `vitest coverage rc=1` com a suíte inteira caindo na COLETA:
// "Cannot find module '../data/preview-data.mjs' imported from api/preview.mjs".
// data/preview-data.mjs é artefato de build (gitignored, gerado por
// scripts/gen-preview-data.mjs no `pnpm build`) — num checkout limpo ele não
// existe, e NENHUM teste pode depender dele. `vi.mock` com factory não salva:
// o caminho do mock também precisa resolver no disco (era a falha real).
//
// Estes guardas impedem as duas regressões da mesma classe:
//   1. alguém commitar o artefato (ou tirar o ignore) — a suíte volta a
//      depender de build;
//   2. alguém voltar a importar o artefato estaticamente num teste — a coleta
//      quebra e a cobertura nunca é medida.
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ARTEFATO = 'data/preview-data.mjs';
const NODE = process.execPath;
const VITEST = join(RAIZ, 'node_modules', 'vitest', 'vitest.mjs');
const TEM_GIT = spawnSync('git', ['--version'], { encoding: 'utf8' }).error === undefined;

/** Ambiente do filho sem as variais do worker do vitest atual. */
function envLimpo() {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && !/^VITEST/i.test(k)) env[k] = v;
  }
  return env;
}

/** Todo *.test.ts de src/ (o include do vitest.config.ts). */
function arquivosDeTeste(dir = join(RAIZ, 'src')): string[] {
  const achados: string[] = [];
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entrada.name);
    if (entrada.isDirectory()) achados.push(...arquivosDeTeste(p));
    else if (entrada.name.endsWith('.test.ts')) achados.push(p);
  }
  return achados;
}

const copias: string[] = [];
afterAll(() => {
  for (const d of copias) rmSync(d, { recursive: true, force: true });
});

describe('data/preview-data.mjs: artefato de build, nunca dependencia da suíte', () => {
  it.skipIf(!TEM_GIT)('esta ignorado pelo git e nao versionado', () => {
    const ignore = spawnSync('git', ['check-ignore', '-q', ARTEFATO], {
      cwd: RAIZ,
      encoding: 'utf8',
    });
    // rc 0 = o git ignora o caminho (artefato de build, gerado no build)
    expect(ignore.status, `${ignore.stdout ?? ''}${ignore.stderr ?? ''}`).toBe(0);

    const tracked = spawnSync('git', ['ls-files', 'data/'], {
      cwd: RAIZ,
      encoding: 'utf8',
    });
    expect(tracked.stdout ?? '').not.toContain('preview-data.mjs');
  });

  it('nenhum teste importa o artefato estaticamente', () => {
    const ofensores: string[] = [];
    for (const arquivo of arquivosDeTeste()) {
      const src = readFileSync(arquivo, 'utf8');
      // import estatico do artefato do repo — quebra a coleta num checkout limpo
      if (/from\s+['"][^'"]*data\/preview-data\.mjs['"]/.test(src)) {
        ofensores.push(relative(RAIZ, arquivo));
      }
      // vi.mock com factory tambem exige resolver o caminho no disco
      if (/vi\.mock\(\s*['"][^'"]*data\/preview-data\.mjs['"]/.test(src)) {
        ofensores.push(relative(RAIZ, arquivo));
      }
    }
    expect(ofensores).toEqual([]);
  });

  it('quem exercita api/preview.mjs provisiona o fixture antes de importar', () => {
    const semFixture: string[] = [];
    for (const arquivo of arquivosDeTeste()) {
      const src = readFileSync(arquivo, 'utf8');
      if (!/api\/preview\.mjs/.test(src)) continue;
      const importaEstatico = /from\s+['"][^'"]*preview-data\.mjs['"]/.test(src);
      const provisiona = /writeFileSync/.test(src);
      if (importaEstatico || !provisiona) semFixture.push(relative(RAIZ, arquivo));
    }
    expect(semFixture).toEqual([]);
  });

  // timeout explicito: o filho sobe um vitest inteiro (startup + coleta + run).
  it('a suite de sessao passa num checkout limpo, sem o artefato no disco', { timeout: 120_000 }, () => {
    // Prova real sem mutar o repo: copia minima (SEM data/preview-data.mjs)
    // com node_modules por symlink e roda o vitest la dentro. Delecao no repo
    // nao eh opcao — correria com os workers paralelos da propria suite.
    const copia = mkdtempSync(join(tmpdir(), 'lifelog-limpo-'));
    copias.push(copia);
    mkdirSync(join(copia, 'src', 'lib'), { recursive: true });
    mkdirSync(join(copia, 'api'), { recursive: true });
    mkdirSync(join(copia, 'data'), { recursive: true });
    cpSync(join(RAIZ, 'package.json'), join(copia, 'package.json'));
    cpSync(join(RAIZ, 'vitest.config.ts'), join(copia, 'vitest.config.ts'));
    cpSync(
      join(RAIZ, 'src', 'lib', 'sessao-ocultos.test.ts'),
      join(copia, 'src', 'lib', 'sessao-ocultos.test.ts'),
    );
    cpSync(join(RAIZ, 'api', 'session.mjs'), join(copia, 'api', 'session.mjs'));
    cpSync(join(RAIZ, 'api', 'preview.mjs'), join(copia, 'api', 'preview.mjs'));
    expect(existsSync(join(copia, 'data', 'preview-data.mjs'))).toBe(false);
    symlinkSync(join(RAIZ, 'node_modules'), join(copia, 'node_modules'), 'dir');

    const r = spawnSync(NODE, [VITEST, 'run', 'src/lib/sessao-ocultos.test.ts'], {
      cwd: copia,
      encoding: 'utf8',
      timeout: 180_000,
      env: envLimpo(),
    });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    expect(r.status, out).toBe(0);
    expect(out).toMatch(/Tests\s+\d+ passed/);
    // o fixture do teste tem que ser restaurado/removido — nada de sobrar
    expect(existsSync(join(copia, 'data', 'preview-data.mjs'))).toBe(false);
  });
});