import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

/**
 * api/liberar.mjs — fronteiras do handler que a suite principal não cobre.
 *
 * Gap medido em 06/12/2026 (vitest --coverage): liberar.mjs em 85.59% de
 * statements. Lacunas reais, todas de borda:
 *   - secretOk estourando (headers é getter que lança) → 500 'Erro interno'
 *     em vez de pendurar ou devolver 401
 *   - corpo com JSON inválido → readBody resolve {} → 400
 *   - stream do corpo com erro → resolve {} → 400
 *   - 'main andou' 3x seguidas (e.moved nos 3 tries) → 502 com lastError
 *   - falha não-moved no commit → 502 propagado como resposta, não crash
 * Infra externa (GitHub) mockada por doMock do ocultos-core + fetch stubado.
 */

const mdxOculto = (slug: string) => `---\ntitle: ${slug}\nhidden: true\n---\ncorpo`

const mockRes = () => ({
  status: vi.fn().mockReturnThis(),
  json: vi.fn().mockReturnThis(),
  setHeader: vi.fn(),
})

// req cujo `headers` é um getter que LANÇA — prova o try/catch do secretOk
const mockReqHeadersBoom = ({ method = 'POST', body = { slug: 'meu-post' } } = {}) => {
  const listeners: Record<string, (arg?: unknown) => void> = {}
  const req = {
    method,
    on: vi.fn((evt: string, cb: (arg?: unknown) => void) => { listeners[evt] = cb; return req }),
    destroy: vi.fn(),
  }
  Object.defineProperty(req, 'headers', {
    get() { throw new Error('headers explodiu') },
  })
  setTimeout(() => {
    listeners.data?.(JSON.stringify(body))
    listeners.end?.()
  }, 0)
  return req
}

const mockReq = ({ method = 'POST', body = '{"slug":"meu-post"}', error = false }:
  { method?: string; body?: string; error?: boolean } = {}) => {
  const listeners: Record<string, (arg?: unknown) => void> = {}
  const req = {
    method,
    headers: { authorization: 'Bearer test-secret' },
    on: vi.fn((evt: string, cb: (arg?: unknown) => void) => { listeners[evt] = cb; return req }),
    destroy: vi.fn(),
  }
  setTimeout(() => {
    if (error) { listeners.error?.(new Error('stream quebrado')); return }
    listeners.data?.(body)
    listeners.end?.()
  }, 0)
  return req
}

// liberar.mjs importa o committer de ocultos-core: injetado por doMock
function mockOcultosCore(commitFilesImpl: (p: { files?: unknown[] }) => Promise<unknown>, fs: Record<string, string>) {
  vi.doMock('../../scripts/ocultos-core.mjs', () => ({
    flipHidden: (raw: string) => {
      if (/hidden:\s*false/.test(raw)) return { already: true, raw }
      if (!/hidden:\s*true/.test(raw)) return { missing: true }
      return { flipped: true, raw: raw.replace('hidden: true', 'hidden: false') }
    },
    parseOcultos: (txt: string) => JSON.parse(txt.replace('export default ', '')),
    serializeOcultos: (posts: unknown[]) => `export default ${JSON.stringify(posts)}`,
    removePosts: (posts: { path: string }[], rels: string[]) => posts.filter((p) => !rels.includes(p.path)),
    createGithubCommitter: () => ({
      getFile: async (path: string) => ({ present: true, content: fs[path] ?? '' }),
      commitFiles: commitFilesImpl,
    }),
  }))
}

const FS_BASE = {
  'src/content/posts/meu-post.mdx': mdxOculto('meu-post'),
  'src/content/posts/en/meu-post.mdx': mdxOculto('en-meu-post'),
  'data/ocultos-data.mjs': 'export default [{"path":"meu-post.mdx"},{"path":"en/meu-post.mdx"}]',
}

async function rodarLiberar(
  reqArgs: { method?: string; body?: string; error?: boolean },
  commitFilesImpl: (p: { files?: unknown[] }) => Promise<unknown>,
  fs: Record<string, string>,
) {
  // ordem canônica do projeto (igual a chamaComCommits em liberar.test.ts):
  // doMock PRIMEIRO, resetModules DEPOIS, import por último.
  const res = mockRes()
  const commitFiles = vi.fn(commitFilesImpl)
  mockOcultosCore(commitFiles, fs)
  vi.resetModules()
  // rede nunca sai da máquina: se o mock do ocultos-core não pegar, o handler
  // real bateria no GitHub e o teste morreria por TIMEOUT (5 s), não por assert.
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((async () =>
    new Response('{"message":"sem rede no teste"}', { status: 503 })) as typeof fetch)
  const { default: freshHandler } = await import('../../api/liberar.mjs')
  // req criado DEPOIS do import: o mock agenda setTimeout(0) na construção, e
  // se o req nascesse antes, os eventos 'data'/'end' disparariam antes de o
  // handler registrar os listeners — readBody nunca resolveria (medido:
  // timeout de 5 s, handler pendurado sem nenhuma asserção quebrada).
  try {
    await freshHandler(mockReq(reqArgs) as never, res)
  } finally {
    fetchSpy.mockRestore()
  }
  return res
}

describe('liberar — fronteiras do handler', () => {
  let originalEnv: NodeJS.ProcessEnv
  beforeEach(() => {
    originalEnv = { ...process.env }
    process.env.ADMIN_SECRET = 'test-secret'
    process.env.GH_TOKEN = 'test-token'
    process.env.GH_REPO = 'owner/repo'
  })
  afterEach(() => { process.env = originalEnv; vi.doUnmock('../../scripts/ocultos-core.mjs') })

  it('secretOk estourando devolve 500 Erro interno (não pendura nem 401)', async () => {
    const res = mockRes()
    vi.resetModules()
    const { default: freshHandler } = await import('../../api/liberar.mjs')
    await freshHandler(mockReqHeadersBoom() as never, res)
    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json.mock.calls[0][0]).toMatchObject({ error: 'Erro interno' })
  })

  it('corpo com JSON inválido é lido como vazio → 400 path/slug invalido', async () => {
    const res = mockRes()
    vi.resetModules()
    const { default: freshHandler } = await import('../../api/liberar.mjs')
    await freshHandler(mockReq({ body: '{nao é json' }) as never, res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('stream do corpo com erro resolve vazio → 400', async () => {
    const res = mockRes()
    vi.resetModules()
    const { default: freshHandler } = await import('../../api/liberar.mjs')
    await freshHandler(mockReq({ error: true }) as never, res)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('main mudando 3x seguidas → 502 com as 3 tentativas registradas', async () => {
    let tentativas = 0
    const res = await rodarLiberar(
      {},
      async () => { tentativas++; const e = new Error('main andou'); (e as Error & { moved: boolean }).moved = true; throw e },
      FS_BASE,
    )
    expect(res.status).toHaveBeenCalledWith(502)
    expect(tentativas).toBe(3)
    const p = res.json.mock.calls[0][0]
    expect(p.error).toMatch(/Falha apos 3 tentativas/)
    // lastError acumula TUDO: os 3 'main andou' do retry entram junto com as
    // faltas por tentativa (o mock não tem en/en-meu-post no fs) — a prova que
    // importa é que os 3 retries do commit estão lá.
    const retries = (p.lastError as { error?: string }[]).filter((e) => e.error === 'main andou')
    expect(retries).toHaveLength(3)
  })

  it('falha definitiva no commit (sem moved) → 502 com a mensagem do erro', async () => {
    const res = await rodarLiberar(
      {},
      async () => { throw new Error('GH caiu') },
      FS_BASE,
    )
    expect(res.status).toHaveBeenCalledWith(502)
    expect(res.json.mock.calls[0][0].error).toMatch(/GH caiu/)
  })

  it('nenhum arquivo do par existe → 502? não: 422 Nada foi liberado (miss tratado, não crash)', async () => {
    const res = await rodarLiberar(
      { body: '{"slug":"fantasma"}' },
      async () => ({ commit: 'x' }),
      FS_BASE,
    )
    // contrato REAL: miss total = 422 'Nada foi liberado', não 502 — o 502 é
    // só para exceção/retry esgotado (provado no teste acima).
    expect(res.status).toHaveBeenCalledWith(422)
    expect(res.json.mock.calls[0][0].error).toMatch(/Nada foi liberado/)
  })
})