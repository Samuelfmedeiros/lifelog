import { test, expect } from './fixtures';
import { readdirSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/* =============================================
   Dados DINÂMICOS — lê frontmatter dos MDX
   Toda execução de teste detecta novos posts
   automaticamente. Posts com draft:true pulados.
   ============================================= */

const POSTS_DIR = join(__dirname, '..', 'src', 'content', 'posts');

interface PostData {
  slug: string;
  title: string;
  project: string;
}

// 03/12/2026: o parser simplificado abaixo nao desescapa YAML. Um titulo escrito
// `title: "...no \\\"feito\\\" do agente"` chega ao teste com os backslashes
// literais, enquanto o HTML servido (<title>) recebe o valor JA desescapado pelo
// YAML de verdade. Resultado: `normalizeTitle(post.title)` mantinha `\\"` e o
// toContain reprovava posts CORRETOS (medido: 2 posts, 3 retries cada, CI vermelho
// em main 46936335885). Espelha o que o YAML double-quoted faz: \\ -> \ , \" -> ".
function unescapeYamlDouble(value: string): string {
  return value.replace(/\\(.)/gs, (_m, c: string) => {
    if (c === 'n') return '\n';
    if (c === 't') return '\t';
    if (c === 'r') return '\r';
    return c;
  });
}

function parseFrontmatter(content: string): Record<string, any> {
  // Normaliza CRLF (\r\n) -> LF (\n) — os .mdx do repo usam CRLF e a
  // regex /^---\n.../ só casa com LF. Sem isso frontmatter inteiro vira
  // match:null e campos (project/title) leem vazios.
  const norm = content.replace(/\r\n/g, '\n');
  const match = norm.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const fm: Record<string, any> = {};
  for (const line of match[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*(.+)$/);
    if (kv) {
      let val: any = kv[2].trim();
      // aspas duplas do YAML carregam escapes (\\ e \"); sem desescapar, o titulo
      // do teste divergia do <title> servido e o post reprovava sem estar errado.
      if (val.startsWith('"') && val.endsWith('"')) val = unescapeYamlDouble(val.slice(1, -1));
      if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1);
      if (val === 'true') val = true;
      if (val === 'false') val = false;
      fm[kv[1]] = val;
    }
  }
  return fm;
}

// Título do frontmatter e `<title>` servido passam por escapes diferentes:
// no MDX a aspa pode chegar como `\"`, no HTML pode vir `"`. Sem
// normalizar, um post correto reprova no e2e (medido em 02/12/2026).
function normalizeTitle(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\\(["'`])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function loadPosts(dir: string = POSTS_DIR): PostData[] {
  const files = readdirSync(dir).filter(f => f.endsWith('.mdx'));
  const posts: PostData[] = [];
  for (const file of files) {
    const content = readFileSync(join(dir, file), 'utf-8');
    const fm = parseFrontmatter(content);
    if (fm.draft) continue; // Pula rascunhos automaticamente
    if (fm.hidden) continue; // Pula posts hidden — espelha src/pages/post/[slug].astro (filtro !p.data.hidden)
    posts.push({
      slug: file.replace(/\.mdx$/, ''),
      title: fm.title || '',
      project: fm.project || '',
    });
  }
  return posts;
}

// 🚀 Carregado dinamicamente! Testes nunca mais desatualizados.
const POSTS = loadPosts();
// EN pode ter post sem par PT (traducao independente): contagem própria.
const EN_POSTS = loadPosts(join(POSTS_DIR, 'en'));

// Pills dinâmicas: 'all' + projetos únicos reais (ordem estável do DOM)
// data-filter-project usa o ID minúsculo (matches src/lib/projects.ts)
const PROJECT_ORDER_IDS = ['arachne', 'dogwalk', 'portfolio', 'capivara', 'tatuengine', 'seguranca', 'lifelog', 'estudos', 'descobertas', 'yurumi'];
const PROJECT_LABELS: Record<string, string> = {
  arachne: 'Arachne', dogwalk: 'Dogwalk', portfolio: 'Portfólio', capivara: 'Capivara',
  tatuengine: 'TatuEngine', seguranca: 'Segurança', lifelog: 'LifeLog', estudos: 'Estudos', descobertas: 'Descobertas', yurumi: 'Yurumi',
};
const UNIQUE_PROJECTS = [...new Set(POSTS.map(p => p.project).filter(Boolean))];
const PROJECT_PILLS = ['all', ...PROJECT_ORDER_IDS.filter(p => UNIQUE_PROJECTS.includes(p))];
const PROJECT_PILL_LABELS = PROJECT_PILLS.map(p => p === 'all' ? 'Todos' : PROJECT_LABELS[p]);

const NAV_LINKS = ['Início', 'Arquivo', 'Sobre'];

// Helper: count visible post cards
async function visiblePosts(page: any) {
  return page.locator('.post-card').evaluateAll(
    (els: HTMLElement[]) => els.filter(el => el.style.display !== 'none').length
  );
}

// Helper: get visible post title texts
async function visiblePostTitles(page: any) {
  return page.locator('.post-card').evaluateAll(
    (els: HTMLElement[]) => els
      .filter(el => el.style.display !== 'none')
      .map(el => el.querySelector('h2')?.textContent?.trim() || '')
  );
}

/* =============================================
   1. Homepage — carregamento e estrutura
   ============================================= */

test.describe('Homepage', () => {
  test('deve carregar com título e descrição', async ({ page, goto }) => {
    await goto('/');
    await expect(page).toHaveTitle(/LifeLog/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('LifeLog');
    await expect(page.locator('h1 + p + p')).toContainText('Dev · Projetos · Estudos · Descobertas');
  });

  test(`deve exibir todos os ${POSTS.length} posts na timeline`, async ({ page, goto }) => {
    await goto('/');
    const cards = page.getByRole('article');
    await expect(cards).toHaveCount(POSTS.length);

    // Verificar date-separators (timeline)
    const separators = page.locator('.date-separator');
    expect(await separators.count()).toBeGreaterThanOrEqual(5);
  });

  test('deve ter filtros: busca textual e pills de projeto', async ({ page, goto }) => {
    await goto('/');
    await expect(page.getByLabel(/Buscar posts|Search posts/)).toBeVisible();
    // Project pills — Todos + todos os projetos únicos com posts (dinâmico)
    const projectPills = page.locator('[data-filter-project]');
    expect(await projectPills.count()).toBe(PROJECT_PILLS.length);
  });

  test('deve exibir pills para todos os projetos', async ({ page, goto }) => {
    await goto('/');
    for (const label of PROJECT_PILL_LABELS) {
      await expect(page.locator(`[data-filter-project]`, { hasText: label })).toBeVisible();
    }
  });

  test('deve ter links de navegação no header', async ({ page, goto }) => {
    await goto('/');
    const nav = page.locator('nav');
    for (const label of NAV_LINKS) {
      await expect(nav.locator('a', { hasText: label })).toBeVisible();
    }
    // 25/10: a navbar ganhou um 2º link externo (loja, target=_blank). O locator
    // precisa ser específico, senão o strict mode estoura com 2 elementos — foi
    // exatamente o que reprovou o CI (lifelog.spec:131 e :417).
    await expect(nav.locator('a[target="_blank"]', { hasText: 'Portfólio' })).toBeVisible();
  });
});

/* =============================================
   2. Páginas de Posts individuais (13 posts)
   ============================================= */

test.describe('Páginas de Posts', () => {
  for (const post of POSTS) {
    test(`"${post.slug}" deve renderizar corretamente`, async ({ page }) => {
      const response = await page.goto(`/post/${post.slug}/`);
      expect(response?.status()).toBe(200);

      // Título da página — check that page title contains the post title
      const pageTitle = await page.title();
      expect(normalizeTitle(pageTitle)).toContain(normalizeTitle(post.title));

      // Header do post
      await expect(page.locator('article[data-project]')).toBeVisible();
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();

      // Tema do projeto via data-project
      const themeAttr = await page.locator('article').getAttribute('data-project');
      expect(themeAttr).toBe(post.project);

      // Metadados
      await expect(page.locator('time')).toBeVisible();

      // Tags
      const tags = page.locator('a[href^="/tag/"]');
      expect(await tags.count()).toBeGreaterThanOrEqual(1);

      // Breadcrumb "timeline"
      await expect(page.locator('a[href="/"]', { hasText: 'timeline' }).first()).toBeVisible();

      // Conteúdo
      const prose = page.locator('.prose');
      await expect(prose).toBeVisible();
      expect(await prose.evaluate((el: HTMLElement) => el.textContent?.length || 0)).toBeGreaterThan(50);
    });
  }
});

/* =============================================
   3. Arquivo
   ============================================= */

test.describe('Arquivo', () => {
  test('mostra título e stats', async ({ page, goto }) => {
    await goto('/arquivo');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Arquivo');
  });

  test('agrupa posts por ano', async ({ page, goto }) => {
    await goto('/arquivo');
    const yearSections = page.locator('h2');
    expect(await yearSections.count()).toBeGreaterThanOrEqual(1);
  });

  test('links de posts navegam corretamente', async ({ page, goto }) => {
    await goto('/arquivo');
    const firstLink = page.locator('section.mb-10 a[href^="/post/"]').first();
    await firstLink.click();
    await page.waitForURL(/\/post\//);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

/* =============================================
   4. Sobre
   ============================================= */

test.describe('Sobre', () => {
  test('mostra estatísticas: Posts=32, Projetos=6, Desde=2026', async ({ page, goto }) => {
    await goto('/sobre');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Sobre o LifeLog');

    // 3 stat cards em grid-cols-3
    const statCards = page.locator('.grid.grid-cols-3 > div');
    expect(await statCards.count()).toBe(3);

    // Verificar valores
    const values = await statCards.evaluateAll((cards: HTMLElement[]) =>
      cards.map(c => ({
        number: c.querySelector('p:first-child')?.textContent?.trim(),
        label: c.querySelector('p:last-child')?.textContent?.trim(),
      }))
    );
    expect(values.find(v => v.number === String(POSTS.length) && v.label === 'Posts')).toBeTruthy();
    // Projetos = unique projects with posts (6: arachne, dogwalk, portfolio, capivara, tatuengine, descobertas)
    const projValue = values.find(v => v.label === 'Projetos');
    expect(projValue).toBeTruthy();
    expect(projValue?.number).toBe(String(UNIQUE_PROJECTS.length));
    expect(parseInt(projValue!.number || '0')).toBeGreaterThanOrEqual(4);
    expect(values.find(v => v.label === 'Desde')).toBeTruthy();
  });

  test('links: Portfolio e RSS', async ({ page, goto }) => {
    await goto('/sobre');

    // Portfolio link — use the content ul's portfolio link
    const portfolioLink = page.locator('article a[href*="portifolio"]').first();
    await expect(portfolioLink).toBeVisible();

    // RSS link — use first (content area)
    const rssLink = page.locator('article a[href="/rss.xml"]').first();
    await expect(rssLink).toBeVisible();
  });

  test('terminal widget interativo funciona', async ({ page, goto }) => {
    await goto('/sobre');
    await expect(page.locator('.terminal-widget')).toBeVisible();
  });
});

/* =============================================
   5. RSS Feed
   ============================================= */

test.describe('RSS Feed', () => {
  test('XML válido com todos os posts', async ({ goto }) => {
    const response = await goto('/rss.xml');
    expect(response?.ok()).toBeTruthy();
    expect(response?.headers()['content-type'] || '').toContain('xml');

    const text = await response!.text();
    expect(text).toContain('<?xml');
    expect(text).toContain('<rss');
    expect(text).toContain('<channel>');

    const items = (text.match(/<item>/g) || []).length;
    const ptCount = POSTS.length;
    // Cacada 13/09 (PR seo-hunt): /rss.xml e so PT; EN vive em /en/rss.xml.
    // O antigo "PT + EN" no mesmo feed era o bug B5 (assinante recebia misto).
    expect(items).toBe(ptCount);
    expect(text).toContain('<language>pt-br</language>');
    expect(text).not.toContain('<link>https://lifelog.seu.pet/en/post/');

    // Todos os slugs e contexto de títulos presentes
    for (const post of POSTS) {
      expect(text).toContain(post.slug);
    }
  });

  test('/en/rss.xml so EN', async ({ goto }) => {
    const response = await goto('/en/rss.xml');
    expect(response?.ok()).toBeTruthy();
    const text = await response!.text();
    const items = (text.match(/<item>/g) || []).length;
    // Contagem do acervo EN, nao do PT: existe post EN sem par PT
    // (traducao independente) e isso derrubava o teste desde 02/11.
    expect(items).toBe(EN_POSTS.length);
    for (const post of EN_POSTS) {
      expect(text).toContain(post.slug);
    }
    expect(text).toContain('<language>en-us</language>');
    expect(text).not.toContain('<link>https://lifelog.seu.pet/post/');
    // slugs EN sao traduzidos (ex.: bitmamba-1b-training... vs treinando...),
    // entao nao da pra exigir o slug PT aqui; a contagem + prefixo /en/post/ garante.
  });
});

/* =============================================
   6. Filtros (client-side JS)
   ============================================= */

test.describe('Filtros', () => {
  test.beforeEach(async ({ goto }) => {
    await goto('/');
  });

  test('busca textual filtra posts', async ({ page }) => {
    const dogwalkCount = POSTS.filter(p => p.project === 'dogwalk').length;
    await page.getByLabel(/Buscar posts|Search posts/).fill('Dogwalk');
    await page.waitForTimeout(200);
    const count = await visiblePosts(page);
    expect(count).toBeGreaterThanOrEqual(dogwalkCount);

    const titles = await visiblePostTitles(page);
    expect(titles.some((t: string) => t.toLowerCase().includes('dogwalk'))).toBeTruthy();
  });

  test('filtro de projeto "Arachne" mostra posts corretos', async ({ page }) => {
    const expected = POSTS.filter(p => p.project === 'arachne').length;
    await page.locator('[data-filter-project="arachne"]').click();
    await page.waitForTimeout(200);
    const count = await visiblePosts(page);
    expect(count).toBeGreaterThanOrEqual(expected);
  });

  test('filtro de projeto "Capivara" mostra posts corretos', async ({ page }) => {
    const expected = POSTS.filter(p => p.project === 'capivara').length;
    await page.locator('[data-filter-project="capivara"]').click();
    await page.waitForTimeout(200);
    const count = await visiblePosts(page);
    expect(count).toBe(expected);
  });

  test('filtro de projeto + busca combinados (Dogwalk + infra)', async ({ page }) => {
    await page.locator('[data-filter-project="dogwalk"]').click();
    await page.waitForTimeout(100);
    await page.getByLabel(/Buscar posts|Search posts/).fill('infraestrutura');
    await page.waitForTimeout(200);
    const count = await visiblePosts(page);
    expect(count).toBe(1); // só primeiros-passos-infra-dogwalk
  });

  test('"Todos" reset mostra todos os posts', async ({ page }) => {
    const arachnPosts = POSTS.filter(p => p.project === 'arachne').length;
    await page.locator('[data-filter-project="arachne"]').click();
    await page.waitForTimeout(100);
    expect(await visiblePosts(page)).toBe(arachnPosts);

    await page.locator('[data-filter-project="all"]').click();
    await page.waitForTimeout(100);
    expect(await visiblePosts(page)).toBe(POSTS.length);
  });

  test('filtro de texto aleatório não encontra posts', async ({ page }) => {
    await page.getByLabel(/Buscar posts|Search posts/).fill('xyz-nada-aqui-999');
    await page.waitForTimeout(200);
    const count = await visiblePosts(page);
    expect(count).toBe(0);
  });

  test('estado vazio quando nenhum post corresponde', async ({ page }) => {
    await page.getByLabel(/Buscar posts|Search posts/).fill('xyz-nao-existe-123');
    await page.waitForTimeout(200);
    expect(await visiblePosts(page)).toBe(0);
  });

  test('filtro de projeto TatuEngine mostra posts corretos', async ({ page }) => {
    const expected = POSTS.filter(p => p.project === 'tatuengine').length;
    await page.locator('[data-filter-project="tatuengine"]').click();
    await page.waitForTimeout(200);
    expect(await visiblePosts(page)).toBe(expected);
  });

})

/* =============================================
   7. Navegação
   ============================================= */

test.describe('Navegação', () => {
  test('header links navegam entre páginas', async ({ page, goto }) => {
    await goto('/');

    // Início → Arquivo
    await page.locator('nav a', { hasText: 'Arquivo' }).click();
    await expect(page).toHaveURL(/\/arquivo/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Arquivo');

    // Arquivo → Sobre
    await page.locator('nav a', { hasText: 'Sobre' }).click();
    await expect(page).toHaveURL(/\/sobre/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Sobre');

    // Sobre → Início
    await page.locator('nav a', { hasText: 'Início' }).click();
    await expect(page).toHaveURL('/');
  });

  test('home → post → voltar via timeline', async ({ page, goto }) => {
    await goto('/');
    const firstCard = page.locator('.post-card a').first();
    const href = await firstCard.getAttribute('href');
    await firstCard.click();
    await page.waitForURL(`**${href}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Voltar via "timeline" link
    await page.locator('a[href="/"]', { hasText: 'timeline' }).first().click();
    await expect(page).toHaveURL('/');
  });

  test('breadcrumb "timeline" no post', async ({ page, goto }) => {
    await goto('/post/dogwalk-amadurece-testes-playwright/');
    const timeline = page.locator('a[href="/"]', { hasText: 'timeline' }).first();
    await expect(timeline).toBeVisible();
    await timeline.click();
    await expect(page).toHaveURL('/');
  });

  test('link do Portfolio abre em nova aba', async ({ page, goto }) => {
    await goto('/');
    const portfolio = page.locator('nav a[target="_blank"]', { hasText: 'Portfólio' });
    await expect(portfolio).toBeVisible();
    await expect(portfolio).toHaveAttribute('href', /portifolio/);
  });
});

/* =============================================
   8. Responsivo (mobile)
   ============================================= */

test.describe('Responsivo (Mobile)', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('homepage legível', async ({ page, goto }) => {
    await goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.getByRole('article').count()).toBe(POSTS.length);
    const w = await page
      .getByRole('article')
      .first()
      .evaluate((el: HTMLElement) => el.offsetWidth);
    expect(w).toBeGreaterThan(300);
  });

  test('filtros funcionam em mobile', async ({ page, goto }) => {
    await goto('/');
    await page.getByLabel(/Buscar posts|Search posts/).fill('Arachne');
    await page.waitForTimeout(200);
    expect(await visiblePosts(page)).toBeGreaterThanOrEqual(2);
  });

  test('post page legível', async ({ page, goto }) => {
    await goto('/post/primeiros-passos-infra-dogwalk/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.prose')).toBeVisible();
    const w = await page
      .locator('.prose')
      .evaluate((el: HTMLElement) => el.offsetWidth);
    expect(w).toBeGreaterThan(250);
  });

  test('navegação funciona', async ({ page, goto }) => {
    await goto('/');
    await page.locator('nav a', { hasText: 'Arquivo' }).click();
    await expect(page).toHaveURL(/\/arquivo/);
    await page.locator('nav a', { hasText: 'Início' }).click();
    await expect(page).toHaveURL('/');
  });
});

/* =============================================
   9. Temas por Projeto (data-project no html)
   ============================================= */

test.describe('Temas por Projeto', () => {
  // Campanha 23/10/2026: ~350 testes só navegam + leem atributo — seguros em
  // paralelo. Em série custavam ~5min (suite 7.4m no total), colando no teto
  // do runner externo, que matava o processo e reportava falha sem detalhe.
  // O restante da suite segue serial (fullyParallel: false na config).
  test.describe.configure({ mode: 'parallel' });
  for (const post of POSTS) {
    test(`"${post.slug}" tem data-project="${post.project}"`, async ({ page }) => {
      const response = await page.goto(`/post/${post.slug}/`);
      expect(response?.status()).toBe(200);

      // <html> tem data-project correto
      const html = await page.locator('html').getAttribute('data-project');
      expect(html).toBe(post.project);

      // <article> também tem
      const article = await page.locator('article').getAttribute('data-project');
      expect(article).toBe(post.project);
    });
  }
});

/* =============================================
   10. Theme Toggle (light/dark)
   ============================================= */

test.describe('Theme Toggle', () => {
  test('troca entre dark e light ao clicar no rail', async ({ page, goto }) => {
    await goto('/');

    // Theme button is always visible (no popover needed)
    const themeBtn = page.locator('#rail-theme');
    await expect(themeBtn).toBeVisible();
    await themeBtn.click();
    await page.waitForTimeout(500);

    // Should have switched to light
    const theme = await page.locator('html').getAttribute('data-theme');
    expect(theme).toBe('light');

    // Toggle back to dark
    await themeBtn.click();
    await page.waitForTimeout(500);
    const theme2 = await page.locator('html').getAttribute('data-theme');
    expect(theme2).toBe('dark');
  });
});

/* =============================================
   11. Projeto TatuEngine na home
   ============================================= */

test.describe('TatuEngine', () => {
  test('pill TatuEngine existe na home', async ({ page, goto }) => {
    await goto('/');
    const pill = page.locator('[data-filter-project="tatuengine"]');
    await expect(pill).toBeVisible();
    await expect(pill).toContainText('TatuEngine');
  });

  test('pattern wavefield.svg existe', async ({ goto }) => {
    const response = await goto('/patterns/wavefield.svg');
    expect(response?.ok()).toBeTruthy();
  });
});

/* =============================================
   12. Pattern files — existência de SVGs de tema
   ============================================= */

test.describe('Patterns', () => {
  test('pattern shield.svg existe', async ({ goto }) => {
    const response = await goto('/patterns/shield.svg');
    expect(response?.ok()).toBeTruthy();
  });

  test('pattern scribble.svg existe', async ({ goto }) => {
    const response = await goto('/patterns/scribble.svg');
    expect(response?.ok()).toBeTruthy();
  });
});

/* =============================================
   13. Erro 404
   ============================================= */

test.describe('404', () => {
  test('rota inexistente retorna 404', async ({ goto }) => {
    const response = await goto('/pagina-inexistente');
    expect(response?.status()).toBe(404);
  });
});

/* =============================================
   15. Performance e health
   ============================================= */

test.describe('Health', () => {
  test('homepage carrega em < 8s', async ({ goto }) => {
    const start = Date.now();
    await goto('/');
    expect(Date.now() - start).toBeLessThan(8000);
  });

  test('sem erros de console na navegação', async ({ page, goto }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await goto('/');
    await goto('/arquivo');
    await goto('/sobre');
    await goto('/post/arachne-nasceu-frustracao-scrapers/');

    expect(errors).toEqual([]);
  });
});
