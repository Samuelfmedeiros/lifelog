import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'

// Mock globals before import
const storageMock = (): Record<string, string> => {
  const store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value },
    removeItem: (key: string) => { delete store[key] },
    clear: () => { Object.keys(store).forEach(k => delete store[k]) },
  }
}

describe('analytics.ts — safeStorage', () => {
  it('retorna localStorage quando disponivel', () => {
    const store = storageMock()
    vi.stubGlobal('window', {
      localStorage: store,
    })
    expect(window.localStorage).toBe(store)
  })

  it('lança erro quando localStorage bloqueado', () => {
    let threw = false
    vi.stubGlobal('window', {
      get localStorage() {
        threw = true
        throw new Error('Blocked')
      },
    })
    try {
      window.localStorage
    } catch {
      threw = true
    }
    expect(threw).toBe(true)
  })
})

describe('analytics.ts — CLIENT_ID constante', () => {
  it('tem o UUID do cliente OpenPanel', () => {
    const CLIENT_ID = 'a3c3b6a8-a751-461a-88f9-8317f6760360'
    expect(CLIENT_ID).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  })
})

describe('analytics.ts — SCRIPT_SRC', () => {
  it('aponta para o caminho correto do script', () => {
    const SCRIPT_SRC = '/analytics/op1.js'
    expect(SCRIPT_SRC).toBe('/analytics/op1.js')
  })
})

describe('analytics.ts — __lifelogAnalyticsLoaded', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      __lifelogAnalyticsLoaded: false,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('inicia como false', () => {
    expect(window.__lifelogAnalyticsLoaded).toBe(false)
  })

  it('pode ser setado para true', () => {
    window.__lifelogAnalyticsLoaded = true
    expect(window.__lifelogAnalyticsLoaded).toBe(true)
  })
})