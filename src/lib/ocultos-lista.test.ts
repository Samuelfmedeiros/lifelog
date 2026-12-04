/**
 * Contrato da lista de posts ocultos (/ocultos).
 *
 * 04/12/2026 — print de produção: o post "O gargalo que não era a máquina"
 * aparecia DUAS vezes na fila, com capa, título e data idênticos. O conteúdo
 * estava certo (1 registro em data/ocultos-data.mjs, medido regenerando com
 * scripts/gen-ocultos.mjs); o defeito era na página.
 *
 * Este contrato prende as duas pontas que produziam o card duplicado.
 */
import { describe, expect, it } from 'vitest';
import { agruparParaCards, criarEliminaDefasadas } from './ocultos-lista.mjs';

describe('agruparParaCards', () => {
  it('PT e EN do mesmo slug viram UM card', () => {
    const posts = [
      { path: 'en/x.mdx', slug: 'x', lang: 'en', title: 'The bottleneck' },
      { path: 'x.mdx', slug: 'x', lang: 'pt', title: 'O gargalo' },
    ];
    const cards = agruparParaCards(posts);
    expect(cards).toHaveLength(1);
    expect(cards[0].langs).toEqual(['en', 'pt']);
    // primary = o que nao e EN (o titulo PT e o que o Samuel le)
    expect(cards[0].title).toBe('O gargalo');
    expect(cards[0].paths).toEqual(['en/x.mdx', 'x.mdx']);
  });

  it('slugs diferentes nao colapsam', () => {
    const posts = [
      { path: 'a.mdx', slug: 'a', lang: 'pt', title: 'A' },
      { path: 'b.mdx', slug: 'b', lang: 'pt', title: 'B' },
    ];
    expect(agruparParaCards(posts).map((c) => c.slug)).toEqual(['a', 'b']);
  });

  it('entrada sem slug e descartada, nao vira card vazio', () => {
    const cards = agruparParaCards([
      { path: 'sem-slug.mdx', lang: 'pt', title: 'sem slug' },
      { path: 'x.mdx', slug: 'x', lang: 'pt', title: 'X' },
    ]);
    expect(cards).toHaveLength(1);
    expect(cards[0].slug).toBe('x');
  });

  it('grupo so com EN cai no proprio titulo (nao some)', () => {
    const cards = agruparParaCards([
      { path: 'en/y.mdx', slug: 'y', lang: 'en', title: 'Only english' },
    ]);
    expect(cards).toHaveLength(1);
    expect(cards[0].title).toBe('Only english');
    expect(cards[0].langs).toEqual(['en']);
  });

  it('lista vazia nao estoura', () => {
    expect(agruparParaCards([])).toEqual([]);
    expect(agruparParaCards(null as never)).toEqual([]);
  });
});

describe('criarEliminaDefasadas', () => {
  it('duas chamadas concorrentes deixam só a última renderizar', () => {
    // Reprodução do defeito: loadList() chamado 2x (init + clique em Entrar).
    // Sem a trava, as DUAS respostas do fetch appendaavam card — 2 cards
    // idênticos. Com ela, a primeira resposta é descartada.
    const cancela = criarEliminaDefasadas();
    const primeira = cancela.marcar();
    const segunda = cancela.marcar();

    const primeiraRenderiza = cancela.vigente(primeira);
    const segundaRenderiza = cancela.vigente(segunda);

    expect(primeiraRenderiza).toBe(false);
    expect(segundaRenderiza).toBe(true);
    expect([primeiraRenderiza, segundaRenderiza].filter(Boolean)).toHaveLength(1);
  });

  it('chamada isolada continua valendo', () => {
    const cancela = criarEliminaDefasadas();
    const unica = cancela.marcar();
    expect(cancela.vigente(unica)).toBe(true);
  });

  it('tres chamadas sobrepostas rendem um único vencedor', () => {
    const cancela = criarEliminaDefasadas();
    const tokens = [cancela.marcar(), cancela.marcar(), cancela.marcar()];
    const vencedores = tokens.filter((t) => cancela.vigente(t));
    expect(vencedores).toEqual([tokens[tokens.length - 1]]);
  });
});