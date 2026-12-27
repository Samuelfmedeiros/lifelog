import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  PALETTES,
  DEFAULT_PALETTE,
  STORAGE_PALETTE_KEY,
  getPaletteById,
  getSavedPaletteId,
  savePaletteId,
} from './palettes'

describe('palettes.ts — integridade dos dados', () => {
  it('PALETTES contem exatamente 6 paletas', () => {
    expect(PALETTES).toHaveLength(6)
  })

  it.each(PALETTES)(
    'paleta %s tem todos os campos requeridos',
    (palette) => {
      expect(palette.id).toBeTruthy()
      expect(palette.name).toBeTruthy()
      expect(palette.icon).toMatch(/^#[0-9a-fA-F]{6}$/)
      expect(palette.accentDark).toMatch(/^#[0-9a-fA-F]{6}$/)
      expect(palette.accentLight).toMatch(/^#[0-9a-fA-F]{6}$/)
      expect(palette.ctaBg).toMatch(/^#[0-9a-fA-F]{6}$/)
    }
  )

  it('DEFAULT_PALETTE é um id valido', () => {
    expect(DEFAULT_PALETTE).toBe('purple')
    expect(PALETTES.find(p => p.id === DEFAULT_PALETTE)).toBeDefined()
  })
})

describe('getPaletteById', () => {
  it('retorna a paleta correta para um id existente', () => {
    const cyan = getPaletteById('cyan')
    expect(cyan).toBeDefined()
    expect(cyan?.id).toBe('cyan')
    expect(cyan?.name).toBe('Ciano')
  })

  it('retorna o paleta default para id inexistente', () => {
    const result = getPaletteById('nonexistent')
    expect(result.id).toBe(DEFAULT_PALETTE)
  })

  it('retorna o paleta default (purple) para string vazia', () => {
    const result = getPaletteById('')
    expect(result.id).toBe(DEFAULT_PALETTE)
  })
})

describe('getSavedPaletteId', () => {
  let originalLocalStorage: Storage
  let mockLocalStorage: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn>; removeItem: ReturnType<typeof vi.fn> }

  beforeEach(() => {
    originalLocalStorage = global.localStorage
    mockLocalStorage = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    }
    global.localStorage = mockLocalStorage as unknown as Storage
  })

  afterEach(() => {
    global.localStorage = originalLocalStorage
  })

  it('retorna o id salvo se valido', () => {
    mockLocalStorage.getItem.mockReturnValue('cyan')
    expect(getSavedPaletteId()).toBe('cyan')
  })

  it('retorna default se o id salvo nao existe no vocabulario', () => {
    mockLocalStorage.getItem.mockReturnValue('invalid-id')
    expect(getSavedPaletteId()).toBe(DEFAULT_PALETTE)
  })

  it('retorna default se localStorage estiver vazio', () => {
    mockLocalStorage.getItem.mockReturnValue(null)
    expect(getSavedPaletteId()).toBe(DEFAULT_PALETTE)
  })

  it('retorna default se localStorage lanhar erro (modo restritivo)', () => {
    mockLocalStorage.getItem.mockImplementation(() => {
      throw new Error('Storage blocked')
    })
    expect(getSavedPaletteId()).toBe(DEFAULT_PALETTE)
  })
})

describe('savePaletteId', () => {
  let originalLocalStorage: Storage
  let mockLocalStorage: { setItem: ReturnType<typeof vi.fn> }

  beforeEach(() => {
    originalLocalStorage = global.localStorage
    mockLocalStorage = { setItem: vi.fn() }
    global.localStorage = mockLocalStorage as unknown as Storage
  })

  afterEach(() => {
    global.localStorage = originalLocalStorage
  })

  it('salva o id no localStorage', () => {
    savePaletteId('emerald')
    expect(mockLocalStorage.setItem).toHaveBeenCalledWith(STORAGE_PALETTE_KEY, 'emerald')
  })

  it('ignora erro se localStorage estiver bloqueado', () => {
    mockLocalStorage.setItem = vi.fn().mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    // Nao deve lanhar
    expect(() => savePaletteId('blue')).not.toThrow()
  })
})

describe('consistencia de cores', () => {
  it('todos os accentDark sao tons validos de hex', () => {
    for (const p of PALETTES) {
      expect(p.accentDark).toMatch(/^#[0-9a-fA-F]{6}$/)
    }
  })

  it('todos os accentLight sao tons validos de hex', () => {
    for (const p of PALETTES) {
      expect(p.accentLight).toMatch(/^#[0-9a-fA-F]{6}$/)
    }
  })
})