import { describe, it, expect } from 'vitest'
import {
  CONSENT_KEY,
  CONSENT_EVENT,
  DECLINE_CLICKS,
  readConsent,
  writeConsent,
  clearConsent,
  declineStep,
} from './consent'

describe('consent.ts — chaves e constantes', () => {
  it('CONSENT_KEY tem o valor correto', () => {
    expect(CONSENT_KEY).toBe('lifelog-analytics-consent')
  })

  it('CONSENT_EVENT tem o valor correto', () => {
    expect(CONSENT_EVENT).toBe('lifelog-consent')
  })

  it('DECLINE_CLICKS e 6 (produto Samuel)', () => {
    expect(DECLINE_CLICKS).toBe(6)
  })
})

describe('readConsent', () => {
  it('retorna "accepted" quando o storage tem o valor correto', () => {
    const mockStorage = {
      getItem: (key: string) => (key === CONSENT_KEY ? 'accepted' : null),
    } as Storage
    expect(readConsent(mockStorage)).toBe('accepted')
  })

  it('retorna "declined" quando o storage tem o valor correto', () => {
    const mockStorage = {
      getItem: (key: string) => (key === CONSENT_KEY ? 'declined' : null),
    } as Storage
    expect(readConsent(mockStorage)).toBe('declined')
  })

  it('retorna null para valores desconhecidos', () => {
    const mockStorage = {
      getItem: (key: string) => (key === CONSENT_KEY ? 'maybe' : null),
    } as Storage
    expect(readConsent(mockStorage)).toBeNull()
  })

  it('retorna null quando storage e null', () => {
    expect(readConsent(null)).toBeNull()
  })

  it('retorna null quando storage e undefined', () => {
    expect(readConsent(undefined)).toBeNull()
  })

  it('retorna null se getitem lancar erro (modo restritivo)', () => {
    const mockStorage = {
      getItem: () => {
        throw new Error('Security error')
      },
    } as Storage
    expect(readConsent(mockStorage)).toBeNull()
  })
})

describe('writeConsent', () => {
  it('salva "accepted" no storage', () => {
    const items: Record<string, string> = {}
    const mockStorage = {
      setItem: (key: string, value: string) => { items[key] = value },
      getItem: (key: string) => items[key] ?? null,
    } as Storage
    writeConsent(mockStorage, 'accepted')
    expect(items[CONSENT_KEY]).toBe('accepted')
  })

  it('salva "declined" no storage', () => {
    const items: Record<string, string> = {}
    const mockStorage = {
      setItem: (key: string, value: string) => { items[key] = value },
      getItem: (key: string) => items[key] ?? null,
    } as Storage
    writeConsent(mockStorage, 'declined')
    expect(items[CONSENT_KEY]).toBe('declined')
  })

  it('nao falha se storage e null', () => {
    expect(() => writeConsent(null, 'accepted')).not.toThrow()
  })

  it('nao falha se storage e undefined', () => {
    expect(() => writeConsent(undefined, 'accepted')).not.toThrow()
  })

  it('nao falha se setItem lancar erro', () => {
    const mockStorage = {
      setItem: () => { throw new Error('QuotaExceededError') },
    } as Storage
    expect(() => writeConsent(mockStorage, 'accepted')).not.toThrow()
  })
})

describe('clearConsent', () => {
  it('remove a chave do storage', () => {
    const items: Record<string, string> = { [CONSENT_KEY]: 'accepted' }
    const mockStorage = {
      removeItem: (key: string) => { delete items[key] },
      getItem: (key: string) => items[key] ?? null,
    } as Storage
    clearConsent(mockStorage)
    expect(items[CONSENT_KEY]).toBeUndefined()
  })

  it('nao falha se storage e null', () => {
    expect(() => clearConsent(null)).not.toThrow()
  })

  it('nao falha se storage e undefined', () => {
    expect(() => clearConsent(undefined)).not.toThrow()
  })
})

describe('declineStep', () => {
  it('comeca com 1 clicado e 5 restantes', () => {
    const result = declineStep(0)
    expect(result.count).toBe(1)
    expect(result.remaining).toBe(5)
    expect(result.done).toBe(false)
  })

  it('checa 6 cliques e aplica a recusa', () => {
    let count = 0
    for (let i = 0; i < 6; i++) {
      const result = declineStep(count)
      count = result.count
    }
    expect(count).toBe(6)
  })

  it('done e true quando restantes chega a 0', () => {
    let count = 0
    for (let i = 0; i < 6; i++) {
      const result = declineStep(count)
      count = result.count
      if (i < 5) expect(result.done).toBe(false)
    }
    expect(declineStep(6).done).toBe(true)
  })

  it('ignora valores nao numericos', () => {
    const result = declineStep(NaN)
    expect(result.count).toBe(1)
    expect(result.remaining).toBe(5)
  })

  it('ignora numeros negativos', () => {
    const result = declineStep(-5)
    expect(result.count).toBe(1)
    expect(result.remaining).toBe(5)
  })

  it('nao passa de DECLINE_CLICKS na proxima iteracao (continua incrementando)', () => {
    // A funcao nao limita o contador - ele continua incrementando
    // O "done" e true quando remaining chega a 0
    const result = declineStep(5)
    expect(result.count).toBe(6)
    expect(result.remaining).toBe(0)
    expect(result.done).toBe(true)
  })
})