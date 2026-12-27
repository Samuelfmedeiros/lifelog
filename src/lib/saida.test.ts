import { describe, it, expect } from 'vitest'
import { comUtm } from './saida'

describe('saida.ts — comUtm', () => {
  it('adiciona parametros UTM a URL valida', () => {
    const result = comUtm('https://skills.seu.pet/produto', 'button')
    expect(result).toContain('utm_source=lifelog')
    expect(result).toContain('utm_medium=button')
    expect(result).toContain('utm_campaign=sobre')
    expect(result).toContain('utm_content=links')
  })

  it('usar campaign default "sobre"', () => {
    const result = comUtm('https://example.com', 'link')
    expect(result).toContain('utm_campaign=sobre')
  })

  it('usar content default "links"', () => {
    const result = comUtm('https://example.com', 'cta')
    expect(result).toContain('utm_content=links')
  })

  it('personaliza campaign e content quando fornecidos', () => {
    const result = comUtm('https://example.com', 'banner', 'post-lancamento', 'hero')
    expect(result).toContain('utm_campaign=post-lancamento')
    expect(result).toContain('utm_content=hero')
  })

  it('preserva parametros existentes', () => {
    const result = comUtm('https://example.com?existing=param', 'button')
    expect(result).toContain('existing=param')
    expect(result).toContain('utm_source=lifelog')
  })

  it('adiciona parametros a URL sem path', () => {
    const result = comUtm('https://example.com', 'footer')
    expect(result).toBe('https://example.com/?utm_source=lifelog&utm_medium=footer&utm_campaign=sobre&utm_content=links')
  })

  it('retorna URL original para URL invalida', () => {
    const result = comUtm('://invalid-url', 'button')
    expect(result).toBe('://invalid-url')
  })

  it('retorna URL original para URL vazia', () => {
    const result = comUtm('', 'button')
    expect(result).toBe('')
  })
})