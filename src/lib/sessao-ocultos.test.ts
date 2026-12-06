import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Handlers REAIS de sessão/preview de post oculto (api/*.mjs).
//
// Motivo (rodada test 05/12/2026): o e2e de ocultos só exercita /api/* contra
// um deploy Vercel — sob `astro preview` ele dá skip (as functions não rodam
// lá), então o contrato "sem sessão vai para a tela de login" ficava sem prova
// executável nenhuma na suíte local. Esta suite roda os handlers de verdade
// com um shim de req/res, sem subir servidor e sem depender do build.
//
// Tema do gap da rodada: sem sessão, o preview do post oculto cai na tela de
// cadastro (/ocultos) — e com o ambiente desconfigurado (ADMIN_SECRET ausente)
// a resposta tem que falhar clara (503), não virar loop de redirect.

// ── fixture do artefato de build (rodada 2, 06/12/2026) ────────────────────
// data/preview-data.mjs é artefato de build: gitignored, gerado por
// scripts/gen-preview-data.mjs durante o `pnpm build`. Num checkout limpo ele
// NÃO existe — e o import estático de api/preview.mjs derrubava a COLETA da
// suíte inteira com "Cannot find module '../data/preview-data.mjs'": o runner
// media rc=1, 0 teste passava e a cobertura nunca era medida (o gap que esta
// rodada fechou). `vi.mock` com factory não salva: o caminho do mock também
// precisa resolver no disco.
//
// Cura: o teste provisiona o próprio fixture ANTES de importar o handler
// (import dinâmico, resolvido no beforeAll) e restaura o estado original no
// afterAll — build no disco ou não, a suíte roda igual.
const DATA = fileURLToPath(new URL('../../data/preview-data.mjs', import.meta.url));
const FIXTURE = [
  '// fixture do teste de sessao (artefato de build simulado; nao versionado)',
  'export default {',
  '  \'pt/post-de-teste\': \'<html data-project="teste">conteudo do post oculto</html>\',',
  '  \'en/post-de-teste\': \'<html data-project="teste">hidden post content</html>\',',
  '};',
  '',
].join('\n');

/** Conteudo original do artefato; undefined = nao existia no disco. */
let dadosOriginais: string | undefined;
let previewHandler: Handler;

beforeAll(async () => {
  dadosOriginais = existsSync(DATA) ? readFileSync(DATA, 'utf8') : undefined;
  writeFileSync(DATA, FIXTURE, 'utf8');
  previewHandler = (await import('../../api/preview.mjs')).default as Handler;
});

afterAll(() => {
  if (dadosOriginais === undefined) rmSync(DATA, { force: true });
  else writeFileSync(DATA, dadosOriginais, 'utf8');
});

import sessionHandler from '../../api/session.mjs';

const SEGREDO = 'segredo-de-teste-nao-e-o-de-producao';
const MENSAGEM = 'lifelog-ocultos-v1';

/** Resposta capturada do shim estilo Vercel Node runtime. */
type Resposta = {
  status: number;
  headers: Record<string, string>;
  corpo: string;
};

/** Assinatura dos handlers de api/*.mjs (JS sem tipos, cast explicito na chamada). */
type Handler = (req: unknown, res: unknown) => Promise<unknown>;

/** Shim minimo de req (Vercel): method/url/headers/query. */
function reqFalso(opts: {
  method?: string;
  url?: string;
  cookie?: string;
  authorization?: string;
}) {
  const u = new URL(opts.url || '/', 'http://teste.local');
  const headers: Record<string, string> = { cookie: opts.cookie || '' };
  if (opts.authorization !== undefined) headers.authorization = opts.authorization;
  return {
    method: opts.method || 'GET',
    url: opts.url || '/',
    headers,
    query: Object.fromEntries(u.searchParams),
  };
}

/** Shim minimo de res (Vercel/express): status/setHeader/writeHead/send/json/end. */
function resFalso() {
  const st: Resposta = { status: 200, headers: {}, corpo: '' };
  const self = {
    st,
    setHeader(k: string, v: string) {
      st.headers[k.toLowerCase()] = String(v);
      return self;
    },
    writeHead(code: number, headers: Record<string, string> = {}) {
      st.status = code;
      for (const [k, v] of Object.entries(headers)) st.headers[k.toLowerCase()] = String(v);
      return self;
    },
    status(code: number) {
      st.status = code;
      return self;
    },
    send(body: unknown) {
      st.corpo = String(body ?? '');
      return self;
    },
    json(obj: unknown) {
      st.headers['content-type'] = 'application/json';
      st.corpo = JSON.stringify(obj);
      return self;
    },
    end(body?: unknown) {
      if (body !== undefined) st.corpo = String(body);
      return self;
    },
  };
  return self;
}

async function chamar(
  handler: (req: unknown, res: unknown) => Promise<unknown>,
  opts: Parameters<typeof reqFalso>[0],
): Promise<Resposta> {
  const res = resFalso();
  await handler(reqFalso(opts), res);
  return res.st;
}

/** Cookie de sessao valido: HMAC-SHA256(ADMIN_SECRET, MENSAGEM) em hex. */
function cookieValido(): string {
  return createHmac('sha256', SEGREDO).update(MENSAGEM).digest('hex');
}

let adminOriginal: string | undefined;
beforeEach(() => {
  adminOriginal = process.env.ADMIN_SECRET;
  process.env.ADMIN_SECRET = SEGREDO;
});
afterEach(() => {
  if (adminOriginal === undefined) delete process.env.ADMIN_SECRET;
  else process.env.ADMIN_SECRET = adminOriginal;
});

describe('/api/session (troca segredo por cookie)', () => {
  it('sem Authorization: 401', async () => {
    const r = await chamar(sessionHandler as unknown as Handler, { method: 'POST', url: '/api/session' });
    expect(r.status).toBe(401);
    expect(r.corpo).toContain('Segredo invalido');
  });

  it('Bearer com segredo errado: 401', async () => {
    const r = await chamar(sessionHandler as unknown as Handler, {
      method: 'POST',
      url: '/api/session',
      authorization: 'Bearer segredo-errado',
    });
    expect(r.status).toBe(401);
  });

  it('ADMIN_SECRET ausente: 500 com causa clara (nao 401 indistinguivel)', async () => {
    delete process.env.ADMIN_SECRET;
    const r = await chamar(sessionHandler as unknown as Handler, {
      method: 'POST',
      url: '/api/session',
      authorization: `Bearer ${SEGREDO}`,
    });
    expect(r.status).toBe(500);
    expect(r.corpo).toContain('ADMIN_SECRET');
  });

  it('Bearer certo: 200 + cookie HttpOnly/Secure/SameSite=Strict de 12h sem vazar o segredo', async () => {
    const r = await chamar(sessionHandler as unknown as Handler, {
      method: 'POST',
      url: '/api/session',
      authorization: `Bearer ${SEGREDO}`,
    });
    expect(r.status).toBe(200);
    const setCookie = r.headers['set-cookie'] || '';
    expect(setCookie).toContain('lifelog_ocultos=');
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Strict/i);
    expect(setCookie).toContain('Max-Age=43200');
    expect(setCookie).not.toContain(SEGREDO);
    // o cookie guarda o HMAC, nao o segredo
    expect(setCookie).toContain(cookieValido());
    expect(r.headers['cache-control']).toContain('no-store');
  });

  it('DELETE encerra a sessao (Max-Age=0)', async () => {
    const r = await chamar(sessionHandler as unknown as Handler, { method: 'DELETE', url: '/api/session' });
    expect(r.status).toBe(200);
    expect(r.headers['set-cookie']).toContain('Max-Age=0');
  });

  it('GET nao e permitido: 405', async () => {
    const r = await chamar(sessionHandler as unknown as Handler, { url: '/api/session' });
    expect(r.status).toBe(405);
  });
});

describe('/api/preview de post oculto sem sessao', () => {
  it('sem cookie: 307 para a tela de cadastro /ocultos com next=', async () => {
    const r = await chamar(previewHandler as unknown as Handler, {
      url: '/api/preview?lang=pt&slug=post-de-teste',
    });
    expect(r.status).toBe(307);
    const location = r.headers.location || '';
    expect(location.startsWith('/ocultos/')).toBe(true);
    expect(location).toContain('next=');
    expect(decodeURIComponent(location)).toContain('/ocultos/preview/pt/post-de-teste/');
    // nao vaza nada do post no redirect
    expect(r.corpo).toBe('');
  });

  it('cookie forjado: 307 para o login (nao entrega o post)', async () => {
    const r = await chamar(previewHandler as unknown as Handler, {
      url: '/api/preview?lang=pt&slug=post-de-teste',
      cookie: 'lifelog_ocultos=deadbeef',
    });
    expect(r.status).toBe(307);
    expect(r.headers.location || '').toContain('/ocultos/');
    expect(r.corpo).not.toContain('data-project');
  });

  it('ADMIN_SECRET ausente: 503 com causa clara — nao loop de redirect', async () => {
    delete process.env.ADMIN_SECRET;
    const r = await chamar(previewHandler as unknown as Handler, {
      url: '/api/preview?lang=pt&slug=post-de-teste',
    });
    expect(r.status).toBe(503);
    expect(r.corpo).toContain('ADMIN_SECRET');
    expect(r.headers.location).toBeUndefined();
  });
});

describe('/api/preview com sessao valida', () => {
  it('cookie valido: 200 + html do post + noindex + no-store', async () => {
    const r = await chamar(previewHandler as unknown as Handler, {
      url: '/api/preview?lang=pt&slug=post-de-teste',
      cookie: `lifelog_ocultos=${cookieValido()}`,
    });
    expect(r.status).toBe(200);
    expect(r.corpo).toContain('data-project');
    expect(r.headers['x-robots-tag']).toMatch(/noindex/i);
    expect(r.headers['cache-control']).toContain('no-store');
  });

  it('cookie valido url-encoded: 200 (o handler decodifica)', async () => {
    const r = await chamar(previewHandler as unknown as Handler, {
      url: '/api/preview?lang=pt&slug=post-de-teste',
      cookie: `lifelog_ocultos=${encodeURIComponent(cookieValido())}`,
    });
    expect(r.status).toBe(200);
  });

  it('slug inexistente com sessao: 404 (nao confirma existencia)', async () => {
    const r = await chamar(previewHandler as unknown as Handler, {
      url: '/api/preview?lang=pt&slug=nao-existe',
      cookie: `lifelog_ocultos=${cookieValido()}`,
    });
    expect(r.status).toBe(404);
    expect(r.corpo).not.toContain('data-project');
  });

  it('lang=en entrega o par EN do mesmo slug', async () => {
    const r = await chamar(previewHandler as unknown as Handler, {
      url: '/api/preview?lang=en&slug=post-de-teste',
      cookie: `lifelog_ocultos=${cookieValido()}`,
    });
    expect(r.status).toBe(200);
    expect(r.corpo).toContain('hidden post content');
  });
});