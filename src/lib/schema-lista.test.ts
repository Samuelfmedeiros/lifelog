import { describe, it, expect } from 'vitest'
import {
  caminhoPost,
  dataISO,
  schemaHome,
  schemaColecao,
} from './schema-lista'

describe('schema-lista.ts — utilidades', () => {
  describe('caminhoPost', () => {
    it('constrai o caminho correto para slug PT', () => {
      expect(caminhoPost('meu-post')).toBe('/post/meu-post/')
    })

    it('constrai o caminho correto para slug com prefixo en/', () => {
      // en/slug -> slug (strip o prefixo) -> /post/slug/ (locale default = pt)
      expect(caminhoPost('en/meu-post')).toBe('/post/meu-post/')
    })

    it('constrai o caminho correto para locale especifico', () => {
      expect(caminhoPost('meu-post', 'en')).toBe('/en/post/meu-post/')
    })

    it('trata slug com subpasta', () => {
      expect(caminhoPost('projetos/meu-post')).toBe('/post/projetos/meu-post/')
    })
  })

  describe('dataISO', () => {
    it('converte Date para ISO', () => {
      const date = new Date('2026-12-25T10:00:00Z')
      expect(dataISO(date)).toBe('2026-12-25T10:00:00.000Z')
    })

    it('converte string para ISO', () => {
      expect(dataISO('2026-12-25')).toContain('2026-12-25')
    })

    it('retorna epoch para data invalida', () => {
      const result = dataISO('invalid-date')
      expect(result).toBe('1970-01-01T00:00:00.000Z')
    })
  })
})

describe('schemaHome', () => {
  it('retorna null para lista vazia', () => {
    const result = schemaHome({
      site: 'https://lifelog.seu.pet',
      posts: [],
      titulo: 'LifeLog',
      descricao: 'Blog pessoal',
    })
    expect(result).toBeNull()
  })

  it('retorna schema valido com posts', () => {
    const result = schemaHome({
      site: 'https://lifelog.seu.pet',
      posts: [
        { id: 'meu-post', title: 'Meu Post', date: '2026-12-25' },
        { id: 'outro-post', title: 'Outro Post', date: '2026-12-20' },
      ],
      titulo: 'LifeLog',
      descricao: 'Blog pessoal',
    })
    
    expect(result).not.toBeNull()
    expect(result?.['@context']).toBe('https://schema.org')
    expect(result?.['@graph']).toBeDefined()
  })

  it('usa locale en quando fornecido', () => {
    const result = schemaHome({
      site: 'https://lifelog.seu.pet',
      locale: 'en',
      posts: [{ id: 'meu-post', title: 'Meu Post', date: '2026-12-25' }],
      titulo: 'LifeLog',
      descricao: 'Personal blog',
    })
    
    const graph = result?.['@graph'] as any[]
    expect(graph[0].inLanguage).toBe('en')
    expect(graph[1].inLanguage).toBe('en')
  })

  it('nao inclui posts sem titulo', () => {
    const result = schemaHome({
      site: 'https://lifelog.seu.pet',
      posts: [
        { id: 'sem-titulo', title: '', date: '2026-12-25' },
        { id: 'com-titulo', title: 'Com Titulo', date: '2026-12-20' },
      ] as any,
      titulo: 'LifeLog',
      descricao: 'Blog pessoal',
    })
    
    expect(result?.['@graph'][2].numberOfItems).toBe(1)
  })
})

describe('schemaColecao', () => {
  it('retorna null para lista vazia', () => {
    const result = schemaColecao({
      site: 'https://lifelog.seu.pet',
      caminho: '/arquivo/',
      nome: 'Arquivo',
      descricao: 'Posts antigos',
      posts: [],
    })
    expect(result).toBeNull()
  })

  it('retorna schema valido para colecao', () => {
    const result = schemaColecao({
      site: 'https://lifelog.seu.pet',
      caminho: '/arquivo/',
      nome: 'Arquivo',
      descricao: 'Posts antigos',
      posts: [{ id: 'post-velho', title: 'Post Velho', date: '2025-01-01' }],
    })
    
    expect(result).not.toBeNull()
    expect(result?.['@context']).toBe('https://schema.org')
    expect(result?.['@graph'][0]['@type']).toBe('CollectionPage')
    expect(result?.['@graph'][1].numberOfItems).toBe(1)
  })
})