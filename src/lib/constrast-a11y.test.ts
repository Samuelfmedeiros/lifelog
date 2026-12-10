import { describe, it, expect } from 'vitest';

/**
 * Testes de contraste WCAG 2.x
 * Verifica que as cores de texto têm contraste adequado sobre fundos
 */

// Cores do tema dark (base do LifeLog)
const DARK = {
  bg: '#0a0a0f',
  textMuted: '#93a1a9', // Ajustado de #8b949e para WCAG AAA (era 6.42:1, agora 7.44:1)
};

const LIGHT = {
  bg: '#f5f2eb',
  textMuted: '#3f3f46',
};

function sRGBToLin(c: number): number {
  c = c / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return 0.2126 * sRGBToLin(r) + 0.7152 * sRGBToLin(g) + 0.0722 * sRGBToLin(b);
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = luminance(hex1);
  const l2 = luminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Contraste WCAG 2.x', () => {
  describe('Dark mode', () => {
    it('texto muted sobre fundo dark atinge AAA (7:1)', () => {
      const ratio = contrastRatio(DARK.textMuted, DARK.bg);
      expect(ratio).toBeGreaterThanOrEqual(7.0); // AAA = 7:1
    });

    it('texto muted tem contraste adequado (>= 4.5)', () => {
      const ratio = contrastRatio(DARK.textMuted, DARK.bg);
      expect(ratio).toBeGreaterThanOrEqual(4.5); // AA = 4.5:1
    });

    it('ratio de contraste é verificável', () => {
      const ratio = contrastRatio(DARK.textMuted, DARK.bg);
      // Para texto de 14px (tamanho normal), WCAG AA requer 4.5:1, AAA requer 7:1
      expect(ratio).toBeCloseTo(7.44, 1);
    });
  });

  describe('Light mode', () => {
    it('texto muted sobre fundo claro atinge AA (>= 4.5)', () => {
      const ratio = contrastRatio(LIGHT.textMuted, LIGHT.bg);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  });
});