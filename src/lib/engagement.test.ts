import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SCROLL_MARKS,
  engagementKey,
  emit,
  initEngagement,
  markSent,
  nextMark,
  scrollPct,
  shouldSend,
  trackingDisabled,
} from './engagement';

describe('scrollPct', () => {
  it('documento mais curto que a janela = 100%', () => {
    expect(scrollPct(0, 500, 800)).toBe(100);
  });

  it('topo/fim e clamp de overscroll', () => {
    expect(scrollPct(0, 3000, 800)).toBe(0);
    expect(scrollPct(2200, 3000, 800)).toBe(100);
    expect(scrollPct(99999, 3000, 800)).toBe(100);
    expect(scrollPct(-50, 3000, 800)).toBe(0);
  });

  it('valores invalidos nao quebram', () => {
    expect(scrollPct(Number.NaN, 3000, 800)).toBe(0);
    expect(scrollPct(0, 0, 0)).toBe(100);
  });
});

describe('nextMark', () => {
  it('emite o marco cruzado e nunca repete', () => {
    expect(nextMark(24)).toBeNull();
    expect(nextMark(25)).toBe(25);
    expect(nextMark(80, [25, 50, 75])).toBeNull();
    expect(nextMark(100, [25, 50])).toBe(75);
  });

  it('marcos sao 25/50/75/100', () => {
    expect([...SCROLL_MARKS]).toEqual([25, 50, 75, 100]);
  });
});

describe('engagementKey / shouldSend', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('chave e estavel e isolada por prefixo', () => {
    expect(engagementKey('ll', 'scroll', '/post/x:50')).toBe('ll:scroll:/post/x:50');
    expect(engagementKey('', 'click', 'cta')).toBe('eng:click:cta');
  });

  it('respeita sessionStorage quando disponivel', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
    expect(shouldSend('k')).toBe(true);
    data.set('k', '1');
    expect(shouldSend('k')).toBe(false);
  });
});

describe('trackingDisabled', () => {
  it('DNT e GPC desligam', () => {
    expect(trackingDisabled({ doNotTrack: '1' } as unknown as Navigator)).toBe(true);
    expect(trackingDisabled({ globalPrivacyControl: true } as unknown as Navigator)).toBe(true);
    expect(trackingDisabled({ doNotTrack: '0' } as unknown as Navigator)).toBe(false);
  });
});

describe('emit', () => {
  it('chama window.op("track", ...) e engole erro', () => {
    const calls: unknown[][] = [];
    vi.stubGlobal('window', {
      op: (...args: unknown[]) => void calls.push(args),
    });
    emit('ui_click', { site: 'lifelog', id: 'cta', label: 'Ver mais' });
    expect(calls).toEqual([['track', 'ui_click', { site: 'lifelog', id: 'cta', label: 'Ver mais' }]]);
  });

  it('sem window e silencioso', () => {
    vi.stubGlobal('window', undefined);
    expect(() => emit('x', {})).not.toThrow();
  });
});

describe('markSent', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('grava 1 no sessionStorage', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
    markSent('k');
    expect(data.get('k')).toBe('1');
  });

  it('engole erro quando storage indisponível', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => { throw new Error('no storage'); },
      setItem: () => { throw new Error('no storage'); },
    });
    expect(() => markSent('k')).not.toThrow();
  });
});

describe('initEngagement', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('retorna no-op quando window nao existe', () => {
    vi.stubGlobal('window', undefined);
    const cleanup = initEngagement({ site: 'lifelog' });
    expect(typeof cleanup).toBe('function');
    expect(() => cleanup()).not.toThrow();
  });

  it('retorna no-op quando document nao existe', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', undefined);
    const cleanup = initEngagement({ site: 'lifelog' });
    expect(typeof cleanup).toBe('function');
    expect(() => cleanup()).not.toThrow();
  });

  it('retorna no-op quando tracking desabilitado (DNT)', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', { documentElement: { lang: 'pt-BR' } });
    vi.stubGlobal('navigator', { doNotTrack: '1' } as unknown as Navigator);
    const cleanup = initEngagement({ site: 'lifelog' });
    expect(typeof cleanup).toBe('function');
    expect(() => cleanup()).not.toThrow();
  });

  it('instala e remove listener de scroll via cleanup', () => {
    const listeners: Array<{ type: string; fn: EventListener; opts?: boolean | AddEventListenerOptions }> = [];
    const removed: Array<{ type: string; fn: EventListener; opts?: boolean | AddEventListenerOptions }> = [];
    const win = {
      addEventListener: (type: string, fn: EventListener, opts?: boolean | AddEventListenerOptions) => {
        listeners.push({ type, fn, opts });
      },
      removeEventListener: (type: string, fn: EventListener, opts?: boolean | AddEventListenerOptions) => {
        removed.push({ type, fn, opts });
      },
      scrollY: 0,
      innerHeight: 800,
    } as unknown as Window;
    const doc = {
      documentElement: { lang: 'pt-BR', scrollHeight: 3000 },
      location: { pathname: '/x' },
      querySelectorAll: () => [],
      addEventListener: () => {},
      removeEventListener: () => {},
      visibilityState: 'visible',
    } as unknown as Document;
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', doc);
    vi.stubGlobal('location', { pathname: '/x' } as unknown as Location);
    vi.stubGlobal('navigator', {} as unknown as Navigator);

    const cleanup = initEngagement({ site: 'lifelog' });
    // onScroll foi chamado imediatamente (linha 113 do modulo) -> deve ter add scroll listener
    expect(listeners.some((l) => l.type === 'scroll')).toBe(true);

    cleanup();
    expect(removed.some((l) => l.type === 'scroll')).toBe(true);
  });
});
