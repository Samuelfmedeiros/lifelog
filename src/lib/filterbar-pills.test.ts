import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Guarda do worker UI (rodada 5, 06/12/2026): o juiz visual mobile viu o grupo
 * de filtros inconsistente — "Todos" (ativo) com fundo transparente enquanto os
 * demais chips tinham fundo preenchido. Não havia forma de provar o contrato
 * sem render (o E2E está bloqueado por OOM no host), então o contrato fica
 * ASSERTIDO no fonte: pill inativo precisa de fundo preenchido (nunca
 * `transparent`, que faz o chip parecer texto solto) e o ativo continua com o
 * accent + brilho, que é o que o distingue do resto do grupo.
 *
 * Se alguém voltar o fundo do inativo para `transparent`, este teste reprova.
 */
const src = readFileSync(
  fileURLToPath(new URL('../../src/components/FilterBar.astro', import.meta.url)),
  'utf8'
);

/** Bloco do `.pill` base (até o fechamento da regra). */
const pillBase = /\.pill\s*\{([^}]*)\}/.exec(src);
const pillActive = /\.pill\[data-active="true"\]\s*\{([^}]*)\}/.exec(src);

describe('FilterBar — contrato visual dos chips de filtro', () => {
  it('achou as regras .pill e .pill[data-active="true"] no fonte', () => {
    expect(pillBase, 'regra .pill não encontrada em FilterBar.astro').not.toBeNull();
    expect(pillActive, 'regra .pill[data-active="true"] não encontrada').not.toBeNull();
  });

  it('pill INATIVO tem fundo preenchido (nunca transparent)', () => {
    const bg = /background:\s*([^;]+);/.exec(pillBase![1]);
    expect(bg, 'regra .pill sem declaração de background').not.toBeNull();
    expect(bg![1].trim(), 'fundo transparente deixa o chip com cara de texto solto').not.toBe('transparent');
  });

  it('pill ATIVO continua com fundo accent (é o que o distingue do grupo)', () => {
    expect(pillActive![1]).toMatch(/background:\s*var\(--bar-accent/);
  });

  it('todos os chips têm a MESMA geometria: borda de 1px no ativo e no inativo', () => {
    // O ativo usava `border-color: transparent`, que encolhe a caixa em 2px e
    // desalinha o texto em relação aos vizinhos.
    expect(pillActive![1]).not.toMatch(/border-color:\s*transparent/);
    expect(pillBase![1]).toMatch(/border:\s*1px solid/);
  });

  it('o grupo não depende de tema para o fundo do chip (token local, sem :global)', () => {
    // --filter-pill-hover-border/--filter-pill-bg moram no .filter-bar scoped;
    // a regra [data-theme] roubada pelo :global() foi justamente o que fez o
    // pill ativo perder o accent em tema claro.
    expect(src).not.toMatch(/:global\([^)]*\)\s*\.pill/);
  });
});