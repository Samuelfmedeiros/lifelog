import { describe, it, expect } from 'vitest';
import { comUtm } from './saida';

describe('saida.ts — comUtm (UTM tracking)', () => {
  it('adiciona parametros UTM a URL valida', () => {
    const result = comUtm('https://example.com', 'article');
    expect(result).toContain('utm_source=lifelog');
    expect(result).toContain('utm_medium=article');
    expect(result).toContain('utm_campaign=sobre');
    expect(result).toContain('utm_content=links');
  });

  it('preserva query existente e adiciona UTM', () => {
    const result = comUtm('https://example.com?foo=bar', 'tweet');
    expect(result).toContain('foo=bar');
    expect(result).toContain('utm_source=lifelog');
    expect(result).toContain('utm_medium=tweet');
  });

  it('permite sobrescrever valores default', () => {
    const result = comUtm('https://example.com', 'banner', 'lançamento', 'cta-principal');
    // URL encoding de acentos: ç -> %C3%A7
    expect(result).toContain('utm_campaign=lan%C3%A7amento');
    expect(result).toContain('utm_content=cta-principal');
  });

  it('retorna URL original para formato invalido', () => {
    const invalidUrl = '://nao-e-uma-url-valida';
    const result = comUtm(invalidUrl, 'article');
    expect(result).toBe(invalidUrl);
  });

  it('retorna URL original para string vazia (invalida)', () => {
    const result = comUtm('', 'article');
    expect(result).toBe('');
  });

  it('manipula URLs com caminho profundo', () => {
    const result = comUtm('https://example.com/caminho/profundo/arquivo.html', 'email');
    expect(result).toContain('utm_source=lifelog');
    expect(result).toContain('utm_medium=email');
    expect(result).toContain('/caminho/profundo/arquivo.html');
  });
});