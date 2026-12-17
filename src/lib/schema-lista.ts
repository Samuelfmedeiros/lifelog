/**
 * Schema.org para paginas de LISTA (home, arquivo) — Fase 2 do plano AEO.
 *
 * Antes: so o post (`PostLayout.astro`) tinha JSON-LD (`BlogPosting` +
 * `BreadcrumbList`). A home do lifelog.seu.pet era entregue SEM JSON-LD, e um
 * crawler de IA que so ve a home nao tinha como descobrir que aquilo e um blog
 * nem quais URLs de artigo existem. Medido em 16/12/2026.
 *
 * Regra de honestidade (regra do Samuel, contrato §9): o schema descreve o que
 * a pagina REALMENTE mostra. `ItemList.itemListElement` sai dos mesmos posts que
 * o `PostCard` renderiza no DOM, na mesma ordem, e `numberOfItems` confere com o
 * tanto de itens emitidos. Post sem titulo nao entra (nao tem como aparecer na
 * lista sem inventar dado). Lista vazia = schema nulo, nao schema com mentira.
 * (16/12/2026: nota de revisao — o comentario acima saiu com caractere
 * corrompido no meio da frase; frase corrigida e arquivo em ASCII limpo.)
 */

export type PostParaSchema = {
  id: string;
  title: string;
  description?: string;
  date: Date | string;
};

export type Locale = 'pt' | 'en';

const CONTEXTO = 'https://schema.org';

/**slug como o PostCard monta o href: `/post/<slug>/` (sem prefixo `en/`). */
export function caminhoPost(id: string, locale: Locale = 'pt'): string {
  const slug = id.replace(/^en\//, '');
  return locale === 'en' ? `/en/post/${slug}/` : `/post/${slug}/`;
}

function semBarra(site: string): string {
  return (site || '').replace(/\/+$/, '');
}

/** Data em ISO (YYYY-MM-DDTHH:MM:SSZ) — Date ou string aceitos. */
function iso(d: Date | string): string {
  const dt = d instanceof Date ? d : new Date(d);
  return Number.isNaN(dt.getTime()) ? new Date(0).toISOString() : dt.toISOString();
}

/** Posts que dao para descrever sem inventar nada. */
function postsDescreviveis(posts: PostParaSchema[]): PostParaSchema[] {
  return (posts ?? []).filter((p) => p && typeof p.id === 'string' && p.id.length > 0 && typeof p.title === 'string' && p.title.length > 0);
}

function autor(): Record<string, unknown> {
  return { '@type': 'Person', name: 'Samuel Medeiros', url: 'https://portifolio.seu.pet' };
}

function publicador(site: string): Record<string, unknown> {
  return {
    '@type': 'Organization',
    name: 'LifeLog',
    url: semBarra(site) || undefined,
    logo: { '@type': 'ImageObject', url: `${semBarra(site)}/og-default.png` },
  };
}

function itemLista(site: string, locale: Locale, posts: PostParaSchema[]): Record<string, unknown> {
  const base = semBarra(site);
  return {
    '@type': 'ItemList',
    numberOfItems: posts.length,
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    itemListElement: posts.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: base + caminhoPost(p.id, locale),
      name: p.title,
      ...(p.description ? { description: p.description } : {}),
    })),
  };
}

/**
 * Home (pt e en): `WebSite` + `Blog` + `ItemList` dos posts visiveis.
 * `Blog.blogPost` aponta as mesmas URLs do ItemList — sem dado novo, sem promessa.
 */
export function schemaHome(opts: {
  site: string;
  locale?: Locale;
  posts: PostParaSchema[];
  titulo: string;
  descricao: string;
}): Record<string, unknown> | null {
  const posts = postsDescreviveis(opts.posts);
  if (posts.length === 0) return null;
  const locale = opts.locale ?? 'pt';
  const base = semBarra(opts.site);
  const raiz = locale === 'en' ? `${base}/en/` : `${base}/`;
  const lista = itemLista(base, locale, posts);
  const urls = (lista.itemListElement as Array<{ url: string }>).map((li) => li.url);
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'WebSite',
      '@id': raiz,
      url: raiz,
      name: opts.titulo,
      description: opts.descricao,
      inLanguage: locale === 'en' ? 'en' : 'pt-BR',
      publisher: publicador(base),
      author: autor(),
    },
    {
      '@type': 'Blog',
      '@id': raiz,
      url: raiz,
      name: opts.titulo,
      description: opts.descricao,
      inLanguage: locale === 'en' ? 'en' : 'pt-BR',
      author: autor(),
      blogPost: urls.map((url) => ({ '@type': 'BlogPosting', url, author: autor() })),
    },
    lista,
  ];
  return { '@context': CONTEXTO, '@graph': graph };
}

/**
 * Pagina de colecao (/arquivo, /en/archive): `CollectionPage` + `ItemList`.
 */
export function schemaColecao(opts: {
  site: string;
  locale?: Locale;
  posts: PostParaSchema[];
  nome: string;
  descricao: string;
  caminho: string;
}): Record<string, unknown> | null {
  const posts = postsDescreviveis(opts.posts);
  if (posts.length === 0) return null;
  const locale = opts.locale ?? 'pt';
  const base = semBarra(opts.site);
  const url = base + opts.caminho;
  return {
    '@context': CONTEXTO,
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': url,
        url,
        name: opts.nome,
        description: opts.descricao,
        inLanguage: locale === 'en' ? 'en' : 'pt-BR',
        isPartOf: { '@type': 'Blog', '@id': locale === 'en' ? `${base}/en/` : `${base}/`, name: opts.nome },
        author: autor(),
      },
      itemLista(base, locale, posts),
    ],
  };
}

export { iso as dataISO };