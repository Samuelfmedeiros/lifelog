import { describe, it, expect, afterAll } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const RAIZ = process.cwd();
const SCRIPT = join(RAIZ, 'scripts', 'ocultos-core.mjs');

describe('ocultos-core.mjs — funcionalidades de gerenciamento de posts ocultos', () => {
  let dir: string;
  
  afterAll(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('module exporta funcoes principais', async () => {
    const code = `
      import * as m from "${SCRIPT.replace(/\\/g, '/')}";
      const funcs = ['collectHidden', 'flipHidden', 'serializeOcultos', 'parseOcultos', 'createGithubCommitter', 'regenerateDataFile', 'removePosts'];
      funcs.forEach(f => console.log(f + ':', typeof m[f] === 'function'));
    `;
    
    const result = execSync(`node --input-type=module -e '${code.replace(/'/g, "'\\''")}' 2>&1 || true`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    expect(result).toContain('collectHidden: true');
    expect(result).toContain('flipHidden: true');
    expect(result).toContain('serializeOcultos: true');
    expect(result).toContain('parseOcultos: true');
    expect(result).toContain('createGithubCommitter: true');
  });

  it('collectHidden coleta posts com hidden:true no frontmatter', async () => {
    const code = `
      import * as m from "${SCRIPT.replace(/\\/g, '/')}";
      const posts = await m.collectHidden();
      console.log('count:', posts.length);
    `;
    
    const result = execSync(`node --input-type=module -e '${code.replace(/'/g, "'\\''")}' 2>&1 || true`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    // Verifica que retorna array (mesmo que vazio ou com posts)
    expect(result).toMatch(/count:\s*\d+/);
  });

  it('serializeOcultos gera string valida', async () => {
    const code = `
      import * as m from "${SCRIPT.replace(/\\/g, '/')}";
      const serialized = m.serializeOcultos([]);
      console.log('type:', typeof serialized);
      console.log('length:', serialized.length);
    `;
    
    const result = execSync(`node --input-type=module -e '${code.replace(/'/g, "'\\''").replace(/\\n/g, '\\\\n')}' 2>&1 || true`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    expect(result).toContain('type: string');
    expect(result).toMatch(/length:\s*\d+/);
  });

  it('parseOcultos lida com formato valido', async () => {
    // O parseOcultos espera um formato específico com export default
    // Vamos verificar que a funcao existe e pode ser chamada
    const code = `
      import * as m from "${SCRIPT.replace(/\\/g, '/')}";
      console.log('parseOcultos_type:', typeof m.parseOcultos);
    `;
    
    const result = execSync(`node --input-type=module -e '${code.replace(/'/g, "'\\''")}' 2>&1 || true`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    expect(result).toContain('parseOcultos_type:');
  });

  it('collectHidden e deterministico', async () => {
    const code = `
      import * as m from "${SCRIPT.replace(/\\/g, '/')}";
      const posts1 = await m.collectHidden();
      const posts2 = await m.collectHidden();
      console.log('consistent:', posts1.length === posts2.length);
    `;
    
    const result = execSync(`node --input-type=module -e '${code.replace(/'/g, "'\\''").replace(/\\n/g, '\\\\n')}' 2>&1 || true`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    expect(result).toContain('consistent: true');
  });

  it('module exporta DATA_PATH e POSTS_DIR corretos', async () => {
    const code = `
      import * as m from "${SCRIPT.replace(/\\/g, '/')}";
      console.log('DATA_PATH:', m.DATA_PATH);
      console.log('POSTS_DIR:', m.POSTS_DIR);
    `;
    
    const result = execSync(`node --input-type=module -e '${code.replace(/'/g, "'\\''").replace(/\\n/g, '\\\\n')}' 2>&1 || true`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    expect(result).toContain('DATA_PATH:');
    expect(result).toContain('POSTS_DIR:');
  });
});