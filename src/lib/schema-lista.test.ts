import { describe, it, expect } from 'vitest'
import { caminhoPost, schemaColecao, schemaHome, type PostParaSchema } from './schema-lista'

const SITE = 'https://lifelog.seu.pet';

const posts: PostParaSchema[] = [
  { id: '2026-12-16-novo', title: 'Post novo', description: 'Desc do novo', date: new Date('2026-12-16T10:00:00Z') },
  { id: 'en/2026-12-15-old', title: 'Post antigo', date: '2026-12-15T10:00:00Z' },
];

describe('caminhoPost', () => {
  it('monta /post/<slug>/ sem o prefixo en/', () => {
    expect(caminhoPost('2026-12-16-novo')).toBe('/post/2026-12-16-novo/');
    expect(caminhoPost('en/2026-12-16-novo', 'en')).toBe('/en/post/2026-12-16-novo/');
  });
});

describe('schemaHome', () => {
  it('emite WebSite + Blog + ItemList com @graph', () => {
    const s = schemaHome({ site: SITE, locale: 'pt', posts, titulo: 'LifeLog', descricao: 'Blog' })!;
    expect(s['@context']).toBe('https://schema.org');
    const tipos = (s['@graph'] as Array<Record<string, unknown>>).map((n) => n['@type']);
    expect(tipos).toEqual(['WebSite', 'Blog', 'ItemList']);
  });

  it('ItemList bate com os posts visiveis (numero e ordem)', () => {
    const s = schemaHome({ site: SITE, locale: 'pt', posts, titulo: 'LifeLog', descricao: 'Blog' })!;
    const lista = (s['@graph'] as Array<Record<string, unknown>>)[2];
    expect(lista.numberOfItems).toBe(2);
    const itens = lista.itemListElement as Array<Record<string, unknown>>;
    expect(itens.map((i) => i.url)).toEqual([
      'https://lifelog.seu.pet/post/2026-12-16-novo/',
      'https://lifelog.seu.pet/post/2026-12-15-old/',
    ]);
    expect(itens[0].position).toBe(1);
    expect(itens[0].name).toBe('Post novo');
    expect(itens[1].description).toBeUndefined(); // nao inventa descricao
  });

  it('blogPost do Blog aponta as mesmas URLs do ItemList', () => {
    const s = schemaHome({ site: SITE, locale: 'pt', posts, titulo: 'LifeLog', descricao: 'Blog' })!;
    const blog = (s['@graph'] as Array<Record<string, unknown>>)[1];
    const urls = (blog.blogPost as Array<Record<string, unknown>>).map((p) => p.url);
    expect(urls).toEqual([
      'https://lifelog.seu.pet/post/2026-12-16-novo/',
      'https://lifelog.seu.pet/post/2026-12-15-old/',
    ]);
  });

  it('locale en usa /en/ e inLanguage en', () => {
    const s = schemaHome({ site: SITE, locale: 'en', posts, titulo: 'LifeLog', descricao: 'Blog' })!;
    const site = (s['@graph'] as Array<Record<string, unknown>>)[0];
    expect(site.url).toBe('https://lifelog.seu.pet/en/');
    expect(site.inLanguage).toBe('en');
  });

  it('post sem titulo nao entra e numberOfItems confere', () => {
    const misto = [...posts, { id: 'x', title: '', date: new Date() }, { id: '', title: 'sem id', date: new Date() }];
    const s = schemaHome({ site: SITE, locale: 'pt', posts: misto, titulo: 'LifeLog', descricao: 'Blog' })!;
    const lista = (s['@graph'] as Array<Record<string, unknown>>)[2];
    expect(lista.numberOfItems).toBe(2);
    expect((lista.itemListElement as unknown[]).length).toBe(2);
  });

  it('lista vazia devolve null (nunca schema com mentira)', () => {
    expect(schemaHome({ site: SITE, locale: 'pt', posts: [], titulo: 'LifeLog', descricao: 'Blog' })).toBeNull();
  });

  it('site com barra no final nao duplica barra na URL', () => {
    const s = schemaHome({ site: 'https://lifelog.seu.pet/', locale: 'pt', posts, titulo: 'LifeLog', descricao: 'Blog' })!;
    const lista = (s['@graph'] as Array<Record<string, unknown>>)[2];
    expect((lista.itemListElement as Array<Record<string, unknown>>)[0].url).toBe('https://lifelog.seu.pet/post/2026-12-16-novo/');
  });
});

describe('schemaColecao', () => {
  it('emite CollectionPage + ItemList', () => {
    const s = schemaColecao({ site: SITE, locale: 'pt', posts, nome: 'Arquivo', descricao: 'Todos os posts', caminho: '/arquivo/' })!;
    const [page, lista] = s['@graph'] as Array<Record<string, unknown>>;
    expect(page['@type']).toBe('CollectionPage');
    expect(page.url).toBe('https://lifelog.seu.pet/arquivo/');
    expect((page.isPartOf as Record<string, unknown>)['@id']).toBe('https://lifelog.seu.pet/');
    expect(lista.numberOfItems).toBe(2);
  });

  it('locale en aponta isPartOf para /en/', () => {
    const s = schemaColecao({ site: SITE, locale: 'en', posts, nome: 'Archive', descricao: 'All posts', caminho: '/en/archive/' })!;
    const page = (s['@graph'] as Array<Record<string, unknown>>)[0];
    expect((page.isPartOf as Record<string, unknown>)['@id']).toBe('https://lifelog.seu.pet/en/');
  });

  it('lista vazia devolve null', () => {
    expect(schemaColecao({ site: SITE, locale: 'pt', posts: [], nome: 'Arquivo', descricao: 'x', caminho: '/arquivo/' })).toBeNull();
  });
});