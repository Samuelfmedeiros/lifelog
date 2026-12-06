import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { checkRate } from '../../api/recusar.mjs'

/**
 * api/recusar.mjs — vias de persistência e fronteiras do handler.
 *
 * Gap medido em 06/12/2026 (vitest --coverage, cobertura da rodada):
 * recusar.mjs em 70.49% de statements. Os testes existentes provam só o
 * caminho feliz das duas vias (issue 201 + PUT 200). Ficavam sem prova:
 *   - reuso do SHA quando docs/recusas/<slug>.md já existe (PUT sobescreve)
 *   - falha de cada via (issue 500, arquivo 500, rede caída) — o handler
 *     devolve 200 mesmo assim, com `errors` preenchido (contrato real)
 *   - corpo com JSON inválido / stream com erro → readBody resolve {}
 *   - janela do rate limit expirando e zerando o contador
 * Nenhum fetch sai da máquina: globalThis.fetch é stubado.
 */

// ─── handler completo (vias mockadas por stub de fetch) ──────────────────

type ResMock = ReturnType<typeof mockRes>

const mockRes = () => ({
  status: vi.fn().mockReturnThis(),
  json: vi.fn().mockReturnThis(),
  setHeader: vi.fn(),
  end: vi.fn(),
})

const mockReq = (
  { method = 'POST', auth = 'Bearer admin-secret', body = '{"slug":"meu-post","nota":"refazer o gancho"}', ip = '10.1.2.3', raw, error = false }:
  { method?: string; auth?: string; body?: string; ip?: string; raw?: string; error?: boolean } = {},
) => {
  const listeners: Record<string, (arg?: unknown) => void> = {}
  const req = {
    method,
    headers: { authorization: auth, 'x-forwarded-for': ip },
    socket: { remoteAddress: ip },
    on: vi.fn((evt: string, cb: (arg?: unknown) => void) => {
      listeners[evt] = cb
      return req
    }),
    destroy: vi.fn(),
  }
  setTimeout(() => {
    if (error) {
      listeners.error?.(new Error('stream quebrado'))
      return
    }
    if (raw !== undefined) {
      listeners.data?.(raw)
    } else {
      listeners.data?.(body)
    }
    listeners.end?.()
  }, 0)
  return req
}

type FetchCase = {
  issueStatus?: number
  contentsStatus?: number
  contentsSha?: string | null
  putStatus?: number
  throwOn?: string
}

async function rodar(caso: FetchCase = {}, reqArgs: Record<string, unknown> = {}) {
  process.env.ADMIN_SECRET = 'admin-secret'
  process.env.GH_TOKEN = 'test-token'
  const {
    issueStatus = 201,
    contentsStatus = 404,
    contentsSha = null,
    putStatus = 200,
    throwOn = '',
  } = caso
  vi.resetModules()
  const mod = await import('../../api/recusar.mjs')
  const res = mockRes()
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url)
    const isPut = String(init?.method ?? 'GET').toUpperCase() === 'PUT'
    if (throwOn && u.includes(throwOn)) throw new Error('rede caiu')
    if (u.includes('/issues')) {
      return issueStatus === 201
        ? Response.json({ number: 7, html_url: 'https://github.com/o/r/issues/7' }, { status: 201 })
        : new Response('{"message":"boom"}', { status: issueStatus })
    }
    // GET lê o arquivo (busca SHA); PUT escreve — mesmo path, métodos distintos
    if (isPut) {
      return putStatus === 200 || putStatus === 201
        ? Response.json({ commit: { sha: 'cafebabe' } }, { status: putStatus })
        : new Response('{"message":"nope"}', { status: putStatus })
    }
    if (u.includes('/contents/')) {
      if (contentsStatus === 404) return new Response('{"message":"Not Found"}', { status: 404 })
      return Response.json({ sha: contentsSha }, { status: contentsStatus })
    }
    return new Response('{}', { status: 200 })
  }) as typeof fetch)
  await mod.default(mockReq(reqArgs), res)
  fetchSpy.mockRestore()
  return res
}

const payload = (res: ResMock) => res.json.mock.calls[0][0]

describe('recusar — vias de persistência', () => {
  let originalEnv: NodeJS.ProcessEnv
  beforeEach(() => { originalEnv = { ...process.env } })
  afterEach(() => { process.env = originalEnv })

  it('PUT reusa o SHA quando o arquivo de recusa já existe (sobrescreve, não duplica)', async () => {
    let putBody: Record<string, unknown> = {}
    process.env.ADMIN_SECRET = 'admin-secret'
    process.env.GH_TOKEN = 'test-token'
    vi.resetModules()
    const mod = await import('../../api/recusar.mjs')
    const res = mockRes()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url)
      if (u.includes('/contents/')) {
        if (init?.method === 'PUT' || (init?.body && String(init.body).includes('content'))) {
          putBody = JSON.parse(String(init?.body ?? '{}'))
          return Response.json({ commit: { sha: 'novo123' } }, { status: 200 })
        }
        return Response.json({ sha: 'sha-antigo-123' }, { status: 200 })
      }
      return Response.json({ number: 9, html_url: 'u' }, { status: 201 })
    }) as typeof fetch)
    await mod.default(mockReq({ ip: '10.9.9.1' }), res)
    fetchSpy.mockRestore()

    expect(res.status).toHaveBeenCalledWith(200)
    expect(putBody.sha).toBe('sha-antigo-123')
    // conteúdo em base64 contém a nota sanitizada
    const decoded = Buffer.from(String(putBody.content), 'base64').toString('utf-8')
    expect(decoded).toContain('# Recusa: meu-post')
    expect(decoded).toContain('refazer o gancho')
  })

  it('issue com falha (HTTP 500) mantém 200 e reporta o erro no payload', async () => {
    const res = await rodar({ issueStatus: 500 }, { ip: '10.9.9.2' })
    expect(res.status).toHaveBeenCalledWith(200)
    const p = payload(res)
    expect(p.ok).toBe(true)
    expect(p.issue.ok).toBe(false)
    expect(p.file.ok).toBe(true)
    expect(p.errors).toEqual(['issue: GitHub API: 500'])
  })

  it('arquivo com falha no PUT mantém 200 e reporta o erro da via 2', async () => {
    const res = await rodar({ putStatus: 500 }, { ip: '10.9.9.3' })
    const p = payload(res)
    expect(p.file.ok).toBe(false)
    expect(p.file.error).toMatch(/GitHub API: 500/)
    expect(p.errors).toEqual(['file: GitHub API: 500'])
  })

  it('rede caída nas duas vias não derruba o handler — 200 com os 2 erros', async () => {
    const res = await rodar({ throwOn: 'api.github.com' }, { ip: '10.9.9.4' })
    const p = payload(res)
    expect(res.status).toHaveBeenCalledWith(200)
    expect(p.issue.ok).toBe(false)
    expect(p.file.ok).toBe(false)
    expect(p.errors).toHaveLength(2)
    expect(p.errors[0]).toMatch(/^issue: /)
    expect(p.errors[1]).toMatch(/^file: /)
  })

  it('corpo com JSON inválido é lido como vazio → 400 sem slug', async () => {
    const res = await rodar({}, { ip: '10.9.9.5', raw: '{nao é json' })
    expect(res.status).toHaveBeenCalledWith(400)
  })

  it('stream do corpo com erro resolve vazio → 400 (não pendura)', async () => {
    const res = await rodar({}, { ip: '10.9.9.6', error: true })
    expect(res.status).toHaveBeenCalledWith(400)
  })
})

describe('checkRate — janela deslizante', () => {
  it('janela expirada zera o contador e volta a permitir', () => {
    const now = vi.spyOn(Date, 'now')
    const ip = `10.5.5.${Math.floor(Math.random() * 250)}`
    now.mockReturnValue(1_000_000)
    // estoura o limite
    for (let i = 0; i < 10; i++) checkRate(ip)
    expect(checkRate(ip)).toBe(false)

    // 30s depois a janela virou: o contador reseta
    now.mockReturnValue(1_000_000 + 30_001)
    expect(checkRate(ip)).toBe(true)

    now.mockRestore()
  })

  it('IPs distintos têm contadores independentes', () => {
    const a = `10.6.6.${Math.floor(Math.random() * 250)}`
    const b = `10.7.7.${Math.floor(Math.random() * 250)}`
    // RATE_MAX = 3: os 3 primeiros passam, o 4º é bloqueado — em cada IP
    for (let i = 0; i < 3; i++) {
      expect(checkRate(a)).toBe(true)
      expect(checkRate(b)).toBe(true)
    }
    expect(checkRate(a)).toBe(false)
    expect(checkRate(b)).toBe(false)
  })
})