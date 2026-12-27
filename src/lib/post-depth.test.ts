import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import {
  computePct,
  depthKey,
  buildPayload,
  alreadySent,
  markSent,
} from './post-depth'

describe('post-depth.ts — computePct', () => {
  it('retorna 0 para valores nao numericos', () => {
    expect(computePct(NaN, 100, 50)).toBe(0)
    expect(computePct(0, NaN, 50)).toBe(0)
    expect(computePct(0, 100, NaN)).toBe(0)
  })

  it('retorna 100 quando scrollHeight <= clientHeight', () => {
    // scrollHeight <= clientHeight significa documento menor que a janela
    expect(computePct(0, 50, 100)).toBe(100)
    expect(computePct(25, 50, 50)).toBe(100)
  })

  it('retorna 100 quando scrollHeight <= 0', () => {
    expect(computePct(0, 0, 50)).toBe(100)
    expect(computePct(0, -10, 50)).toBe(100)
  })

  it('calcula porcentagem corretamente', () => {
    // scrollTop=0, scrollHeight=1000, clientHeight=500
    // maxScroll = 1000 - 500 = 500
    // pct = (0 / 500) * 100 = 0
    expect(computePct(0, 1000, 500)).toBe(0)

    // scrollTop=250, scrollHeight=1000, clientHeight=500
    // pct = (250 / 500) * 100 = 50
    expect(computePct(250, 1000, 500)).toBe(50)

    // scrollTop=500, scrollHeight=1000, clientHeight=500
    // pct = (500 / 500) * 100 = 100
    expect(computePct(500, 1000, 500)).toBe(100)
  })

  it('arredonda para baixo', () => {
    // scrollTop=100, scrollHeight=1000, clientHeight=500
    // pct = (100 / 500) * 100 = 20
    expect(computePct(100, 1000, 500)).toBe(20)

    //scrollTop=150, scrollHeight=1000, clientHeight=500
    // pct = (150 / 500) * 100 = 30
    expect(computePct(150, 1000, 500)).toBe(30)
  })

  it('nao retorna negativo', () => {
    expect(computePct(-100, 1000, 500)).toBe(0)
  })

  it('nao retorna maior que 100', () => {
    expect(computePct(1000, 1000, 500)).toBe(100)
  })
})

describe('post-depth.ts — depthKey', () => {
  it('cria chave com prefixo correto', () => {
    expect(depthKey('/post/meu-post/')).toBe('ll:post-depth:/post/meu-post/')
  })

  it('cria chave com slug simples', () => {
    expect(depthKey('meu-post')).toBe('ll:post-depth:meu-post')
  })
})

describe('post-depth.ts — buildPayload', () => {
  it('constrói payload com todos os campos corretos', () => {
    const result = buildPayload({
      path: '/post/meu-post/',
      title: 'Meu Post',
      slug: 'meu-post',
      locale: 'pt',
      pct: 75,
      ms: 12345,
    })

    expect(result.name).toBe('post_depth')
    expect(result.path).toBe('/post/meu-post/')
    expect(result.properties.__title).toBe('Meu Post')
    expect(result.properties.slug).toBe('meu-post')
    expect(result.properties.locale).toBe('pt-BR')
    expect(result.properties.pct).toBe(75)
    expect(result.properties.ms).toBe(12345)
  })

  it('converte locale en corretamente', () => {
    const result = buildPayload({
      path: '/en/post/meu-post/',
      title: 'My Post',
      slug: 'meu-post',
      locale: 'en',
      pct: 50,
      ms: 5000,
    })

    expect(result.properties.locale).toBe('en')
  })

  it('converte locale pt para pt-BR', () => {
    const result = buildPayload({
      path: '/post/meu-post/',
      title: 'Meu Post',
      slug: 'meu-post',
      locale: 'pt',
      pct: 50,
      ms: 5000,
    })

    expect(result.properties.locale).toBe('pt-BR')
  })

  it('clamp pct entre 0 e 100', () => {
    const resultNeg = buildPayload({
      path: '/post/test/',
      title: 'Test',
      slug: 'test',
      locale: 'pt',
      pct: -50,
      ms: 1000,
    })
    expect(resultNeg.properties.pct).toBe(0)

    const resultPos = buildPayload({
      path: '/post/test/',
      title: 'Test',
      slug: 'test',
      locale: 'pt',
      pct: 150,
      ms: 1000,
    })
    expect(resultPos.properties.pct).toBe(100)
  })

  it('clamp ms para 0 minimo', () => {
    const result = buildPayload({
      path: '/post/test/',
      title: 'Test',
      slug: 'test',
      locale: 'pt',
      pct: 50,
      ms: -100,
    })
    expect(result.properties.ms).toBe(0)
  })
})

describe('post-depth.ts — alreadySent', () => {
  let originalSessionStorage: Storage

  beforeEach(() => {
    originalSessionStorage = global.sessionStorage
    const store: Record<string, string> = {}
    global.sessionStorage = {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, value: string) => { store[key] = value },
      removeItem: (key: string) => { delete store[key] },
      clear: () => { Object.keys(store).forEach(k => delete store[k]) },
    } as Storage
  })

  afterEach(() => {
    global.sessionStorage = originalSessionStorage
  })

  it('retorna true quando ja foi enviado', () => {
    sessionStorage.setItem('test-key', '1')
    expect(alreadySent('test-key')).toBe(true)
  })

  it('retorna false quando nao foi enviado', () => {
    expect(alreadySent('test-key')).toBe(false)
  })

  it('retorna null quando sessionStorage bloqueado', () => {
    vi.spyOn(sessionStorage, 'getItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(alreadySent('test-key')).toBeNull()
  })
})

describe('post-depth.ts — markSent', () => {
  let originalSessionStorage: Storage

  beforeEach(() => {
    originalSessionStorage = global.sessionStorage
    const store: Record<string, string> = {}
    global.sessionStorage = {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, value: string) => { store[key] = value },
      removeItem: (key: string) => { delete store[key] },
      clear: () => { Object.keys(store).forEach(k => delete store[k]) },
    } as Storage
  })

  afterEach(() => {
    global.sessionStorage = originalSessionStorage
  })

  it('marca a chave como enviada', () => {
    markSent('test-key')
    expect(sessionStorage.getItem('test-key')).toBe('1')
  })

  it('nao falha quando sessionStorage bloqueado', () => {
    vi.spyOn(sessionStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(() => markSent('test-key')).not.toThrow()
  })
})