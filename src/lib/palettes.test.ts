import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  PALETTES,
  DEFAULT_PALETTE,
  STORAGE_PALETTE_KEY,
  getPaletteById,
  getSavedPaletteId,
  savePaletteId,
  applyPalette,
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

describe('applyPalette', () => {
  let fakeRootStyle: Record<string, string> = {}
  const setPropertyMock = vi.fn((k: string, v: string) => { fakeRootStyle[k] = v })
  const fakeDocument = {
    documentElement: {
      style: {
        setProperty: setPropertyMock,
      },
    },
  }

  let originalDocument: Document | undefined

  beforeEach(() => {
    originalDocument = global.document
    ;(global as any).document = fakeDocument
    setPropertyMock.mockClear()
    fakeRootStyle = {}
  })

  afterEach(() => {
    if (originalDocument === undefined) delete (global as any).document
    else global.document = originalDocument
  })

  it.each(PALETTES)(
    'aplica variaveis CSS da paleta %s no modo dark',
    (palette) => {
      applyPalette(palette, true)
      expect(setPropertyMock).toHaveBeenCalledWith('--color-accent', palette.accentDark)
      expect(setPropertyMock).toHaveBeenCalledWith('--color-glow', palette.glowDark)
      expect(setPropertyMock).toHaveBeenCalledWith('--color-border', palette.borderDark)
      expect(fakeRootStyle['--navbar-cta-bg']).toBe(palette.ctaBg)
      expect(fakeRootStyle['--navbar-cta-color']).toBe('#ffffff')
    }
  )

  it.each(PALETTES)(
    'aplica variaveis CSS da paleta %s no modo light',
    (palette) => {
      applyPalette(palette, false)
      expect(setPropertyMock).toHaveBeenCalledWith('--color-accent', palette.accentLight)
      expect(setPropertyMock).toHaveBeenCalledWith('--color-glow', palette.glowLight)
      expect(setPropertyMock).toHaveBeenCalledWith('--color-border', palette.borderLight)
      expect(fakeRootStyle['--navbar-cta-bg']).toBe(palette.ctaBg)
    }
  )

  it('deixa --color-accent-soft sem alterar quando a cor e hex (nao rgb)', () => {
    applyPalette(getPaletteById('purple'), true)
    const soft = fakeRootStyle['--color-accent-soft']
    // modo dark: accentDark e hex '#a78bfa' -> o replace(")",...) nao casa, entao fica inalterado
    expect(soft).toBe('#a78bfa')
  })
})