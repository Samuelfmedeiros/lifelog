// Testes de initEngagement — rodada 4 do loop de testes do LifeLog.
// Fecham o gap de cobertura de engagement.ts: scroll, secoes, cliques,
// tempo de pagina, web vitals, erros de JS e limpeza (cleanup).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initEngagement } from './engagement';

type Listener = { type: string; fn: EventListener; opts?: boolean | AddEventListenerOptions };

type Ev = [string, string, Record<string, unknown>];

function makeWorld() {
  const listeners: Listener[] = [];
  const removed: Listener[] = [];
  const storage = new Map<string, string>();
  const events: Ev[] = [];

  let now = 1_000_000_000_000;
  const advance = (ms: number) => {
    now += ms;
  };

  const win = {
    addEventListener: (type: string, fn: EventListener, opts?: boolean | AddEventListenerOptions) => {
      listeners.push({ type, fn, opts });
    },
    removeEventListener: (type: string, fn: EventListener, opts?: boolean | AddEventListenerOptions) => {
      removed.push({ type, fn, opts });
    },
    scrollY: 0,
    innerHeight: 800,
    dispatchEvent: () => true,
    op: () => undefined,
  };

  const doc = {
    documentElement: { lang: 'pt-BR', scrollHeight: 3000 },
    location: { pathname: '/post/x' },
    querySelectorAll: (): Element[] => [],
    addEventListener: (type: string, fn: EventListener, opts?: boolean | AddEventListenerOptions) => {
      listeners.push({ type, fn, opts });
    },
    removeEventListener: (type: string, fn: EventListener, opts?: boolean | AddEventListenerOptions) => {
      removed.push({ type, fn, opts });
    },
    visibilityState: 'visible',
  };

  let ioCallback: ((entries: unknown[]) => void) | null = null;
  let ioDisconnected = false;
  const fakeIO = class {
    constructor(cb: (entries: unknown[]) => void) {
      ioCallback = cb;
    }
    observe = () => {};
    disconnect = () => {
      ioDisconnected = true;
    };
  };

  let poCallback: ((entries: unknown) => void) | null = null;
  let poDisconnected = false;
  const fakePO = class {
    constructor(cb: (entries: unknown) => void) {
      poCallback = cb;
    }
    observe = () => {};
    disconnect = () => {
      poDisconnected = true;
    };
  };

  return {
    listeners,
    removed,
    storage,
    events,
    advance,
    win,
    doc,
    fakeIO,
    fakePO,
    get now() {
      return now;
    },
    get ioCallback() {
      return ioCallback;
    },
    get poCallback() {
      return poCallback;
    },
    get ioDisconnected() {
      return ioDisconnected;
    },
    get poDisconnected() {
      return poDisconnected;
    },
  };
}

type World = ReturnType<typeof makeWorld>;

let realNow: (() => number) | null = null;

function mockNow(w: World) {
  realNow = Date.now;
  (Date as unknown as { now: () => number }).now = () => w.now;
}

function install(w: World, opts: Record<string, unknown> = {}) {
  vi.stubGlobal('window', w.win);
  vi.stubGlobal('document', w.doc);
  vi.stubGlobal('location', { pathname: '/post/x' } as unknown as Location);
  vi.stubGlobal('navigator', {} as unknown as Navigator);
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => w.storage.get(k) ?? null,
    setItem: (k: string, v: string) => void w.storage.set(k, v),
  });
  vi.stubGlobal('IntersectionObserver', w.fakeIO as unknown);
  vi.stubGlobal('PerformanceObserver', w.fakePO as unknown);
  w.win.op = (...args: unknown[]) => void w.events.push(args as unknown as Ev);
  mockNow(w);
  return initEngagement({ site: 'lifelog', ...(opts as Record<string, unknown>) });
}

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => {
  if (realNow) {
    (Date as unknown as { now: () => number }).now = realNow;
    realNow = null;
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('initEngagement — scroll', () => {
  it('emite scroll_depth nos marcos 25/50/75/100 e nao repete na mesma sessao', () => {
    const w = makeWorld();
    install(w, { trackClicks: false, trackVitals: false, trackErrors: false });

    const scrollFn = w.listeners.find((l) => l.type === 'scroll')?.fn;
    expect(scrollFn).toBeDefined();

    const marcar = (y: number) => {
      w.win.scrollY = y;
      scrollFn!({} as unknown as Event);
    };
    marcar(550); // 25% de (3000 - 800)
    marcar(1100); // 50%
    marcar(1650); // 75%
    marcar(2200); // 100%

    const depths = w.events.filter((e) => e[1] === 'scroll_depth');
    expect(depths.map((e) => e[2].pct)).toEqual([25, 50, 75, 100]);
    expect(depths.every((e) => e[2].site === 'lifelog' && e[2].path === '/post/x')).toBe(true);

    // marco ja atingido nao emite de novo (dedupe por sessao via sessionStorage)
    marcar(550);
    expect(w.events.filter((e) => e[1] === 'scroll_depth').map((e) => e[2].pct)).toEqual([
      25,
      50,
      75,
      100,
    ]);
  });

  it('nao emite quando o proximo marco ainda nao foi cruzado', () => {
    const w = makeWorld();
    install(w, { trackClicks: false, trackVitals: false, trackErrors: false });
    const scrollFn = w.listeners.find((l) => l.type === 'scroll')!.fn;
    w.win.scrollY = 550; // 25%
    scrollFn!({} as unknown as Event);
    w.win.scrollY = 700; // ~31% — proximo marco seria 50, nao cruzou
    scrollFn!({} as unknown as Event);
    expect(w.events.filter((e) => e[1] === 'scroll_depth')).toHaveLength(1);
  });
});

describe('initEngagement — secoes', () => {
  it('emite section_time somente depois de ficar >= 1000ms visivel', () => {
    const w = makeWorld();
    const el = { getAttribute: () => 'hero' } as unknown as Element;
    w.doc.querySelectorAll = () => [el];
    install(w, { trackClicks: false, trackVitals: false, trackErrors: false });

    const io = w.ioCallback!;
    expect(io).toBeDefined();

    w.advance(1000); // entra em 1000
    io([{ target: el, isIntersecting: true }] as unknown[]);
    w.advance(600); // agora 1600, permaneceu apenas 600ms
    io([{ target: el, isIntersecting: false }] as unknown[]); // ruido de passagem rapida
    expect(w.events.filter((e) => e[1] === 'section_time')).toHaveLength(0);

    w.advance(1500); // agora 3100
    io([{ target: el, isIntersecting: true }] as unknown[]); // entra de novo em 3100
    w.advance(1000); // agora 4100, permaneceu 1000ms
    io([{ target: el, isIntersecting: false }] as unknown[]);
    const sections = w.events.filter((e) => e[1] === 'section_time');
    expect(sections).toHaveLength(1);
    expect(sections[0][2]).toMatchObject({ section: 'hero', ms: 1000 });
    expect(sections[0][2].site).toBe('lifelog');
    expect(sections[0][2].path).toBe('/post/x');
  });

  it('desliga secoes com trackSections: false', () => {
    const w = makeWorld();
    install(w, {
      trackSections: false,
      trackClicks: false,
      trackVitals: false,
      trackErrors: false,
    });
    expect(w.ioCallback).toBeNull();
  });
});

describe('initEngagement — cliques', () => {
  it('emite ui_click com id e label (truncado a 60)', () => {
    const w = makeWorld();
    vi.stubGlobal('Element', class {});
    const El = globalThis.Element as new () => unknown;
    const el = {
      closest: () => el as unknown as HTMLElement,
      dataset: { analyticsId: 'cta-comprar', analyticsLabel: 'A'.repeat(80) },
    } as unknown as Element;
    const target = new El();
    Object.defineProperty(target, 'closest', { value: () => el });

    install(w, { trackSections: false, trackVitals: false, trackErrors: false });

    const clickFn = w.listeners.find(
      (l) => l.type === 'click' && (l.opts === true || String(l.opts) === 'true')
    )!.fn;
    clickFn!({ target } as unknown as MouseEvent);

    const clicks = w.events.filter((e) => e[1] === 'ui_click');
    expect(clicks).toHaveLength(1);
    expect(clicks[0][2]).toMatchObject({ id: 'cta-comprar' });
    expect(clicks[0][2].label).toBe('A'.repeat(60));
  });

  it('nao repete o mesmo id de clique na sessao (dedupe)', () => {
    const w = makeWorld();
    vi.stubGlobal('Element', class {});
    const El = globalThis.Element as new () => unknown;
    const el = {
      closest: () => el as unknown as HTMLElement,
      dataset: { analyticsId: 'cta-comprar', analyticsLabel: 'Clique aqui' },
    } as unknown as Element;
    const target = new El();
    Object.defineProperty(target, 'closest', { value: () => el });

    install(w, { trackSections: false, trackVitals: false, trackErrors: false });

    const clickFn = w.listeners.find((l) => l.type === 'click')!.fn;
    clickFn!({ target } as unknown as MouseEvent);
    clickFn!({ target } as unknown as MouseEvent);
    expect(w.events.filter((e) => e[1] === 'ui_click')).toHaveLength(1);

    w.storage.set('eng:click:cta-comprar', '1');
    clickFn!({ target } as unknown as MouseEvent);
    expect(w.events.filter((e) => e[1] === 'ui_click')).toHaveLength(1);
  });

  it('desliga cliques com trackClicks: false', () => {
    const w = makeWorld();
    install(w, {
      trackSections: false,
      trackClicks: false,
      trackVitals: false,
      trackErrors: false,
    });
    expect(w.listeners.some((l) => l.type === 'click')).toBe(false);
  });
});

describe('initEngagement — tempo de pagina', () => {
  it('emite engagement_time quando a visita durou >= 1000ms visivel', () => {
    const w = makeWorld();
    install(w, {
      trackSections: false,
      trackClicks: false,
      trackVitals: false,
      trackErrors: false,
    });
    w.advance(1500); // now 2500, visibleSince = 1000
    w.doc.visibilityState = 'hidden';
    const visFn = w.listeners.find((l) => l.type === 'visibilitychange')!.fn;
    visFn!({} as unknown as Event);
    const t = w.events.filter((e) => e[1] === 'engagement_time');
    expect(t).toHaveLength(1);
    expect(t[0][2].ms).toBe(1500);
  });

  it('nao emite quando a visita foi curta (< 1000ms)', () => {
    const w = makeWorld();
    install(w, {
      trackSections: false,
      trackClicks: false,
      trackVitals: false,
      trackErrors: false,
    });
    w.advance(500); // now 1500, visibleSince = 1000
    w.doc.visibilityState = 'hidden';
    w.listeners.find((l) => l.type === 'visibilitychange')!.fn!({} as unknown as Event);
    expect(w.events.filter((e) => e[1] === 'engagement_time')).toHaveLength(0);
  });

  it('pagehide tambem faz flush', () => {
    const w = makeWorld();
    install(w, {
      trackSections: false,
      trackClicks: false,
      trackVitals: false,
      trackErrors: false,
    });
    w.advance(1500);
    const flushFn = w.listeners.find((l) => l.type === 'pagehide')!.fn;
    flushFn!({} as unknown as Event);
    expect(w.events.filter((e) => e[1] === 'engagement_time')[0][2].ms).toBe(1500);
  });
});

describe('initEngagement — erros de JS', () => {
  it('emite js_error com mensagem truncada a 120 caracteres', () => {
    const w = makeWorld();
    install(w, { trackSections: false, trackClicks: false, trackVitals: false });
    const errFn = w.listeners.find((l) => l.type === 'error')!.fn;
    errFn!({ message: 'x'.repeat(200) } as unknown as ErrorEvent);
    const errs = w.events.filter((e) => e[1] === 'js_error');
    expect(errs).toHaveLength(1);
    expect(errs[0][2].message).toHaveLength(120);
  });

  it('mensagem vazia nao emite', () => {
    const w = makeWorld();
    install(w, { trackSections: false, trackClicks: false, trackVitals: false });
    const errFn = w.listeners.find((l) => l.type === 'error')!.fn;
    errFn!({ message: '' } as unknown as ErrorEvent);
    expect(w.events.filter((e) => e[1] === 'js_error')).toHaveLength(0);
  });
});

describe('initEngagement — web vitals', () => {
  it('emite LCP e CLS', () => {
    const w = makeWorld();
    install(w, { trackSections: false, trackClicks: false, trackErrors: false });
    const po = w.poCallback!;
    const list = (entries: unknown[]) => ({ getEntries: () => entries });
    po(list([{ name: 'largest-contentful-paint', startTime: 1234.5 }]));
    po(list([{ name: 'layout-shift', hadRecentInput: false, value: 0.05 }]));
    const vitals = w.events.filter((e) => e[1] === 'web_vital');
    expect(vitals.map((e) => e[2].metric)).toEqual(['LCP', 'CLS']);
    expect(vitals[0][2].value).toBe(Math.round(1234.5));
    expect(vitals[1][2].value).toBe(Math.round(0.05 * 1000));
  });

  it('desliga vitais com trackVitals: false', () => {
    const w = makeWorld();
    install(w, {
      trackVitals: false,
      trackSections: false,
      trackClicks: false,
      trackErrors: false,
    });
    expect(w.poCallback).toBeNull();
  });
});

describe('initEngagement — limpeza', () => {
  it('remove todos os listeners e desconecta observadores', () => {
    const w = makeWorld();
    const el = { getAttribute: () => 'hero' } as unknown as Element;
    w.doc.querySelectorAll = () => [el];
    const cleanup = install(w);

    expect(w.ioCallback).not.toBeNull();
    expect(w.poCallback).not.toBeNull();
    expect(w.listeners.some((l) => l.type === 'scroll')).toBe(true);
    expect(w.listeners.some((l) => l.type === 'click')).toBe(true);
    expect(w.listeners.some((l) => l.type === 'visibilitychange')).toBe(true);
    expect(w.listeners.some((l) => l.type === 'pagehide')).toBe(true);
    expect(w.listeners.some((l) => l.type === 'error')).toBe(true);

    cleanup();

    expect(w.removed.some((l) => l.type === 'scroll')).toBe(true);
    expect(w.removed.some((l) => l.type === 'click')).toBe(true);
    expect(w.removed.some((l) => l.type === 'visibilitychange')).toBe(true);
    expect(w.removed.some((l) => l.type === 'pagehide')).toBe(true);
    expect(w.removed.some((l) => l.type === 'error')).toBe(true);
    expect(w.ioDisconnected).toBe(true);
    expect(w.poDisconnected).toBe(true);
  });
});

describe('initEngagement — desligamento', () => {
  it('com DNT nao instala nenhum listener', () => {
    const w = makeWorld();
    vi.stubGlobal('window', w.win);
    vi.stubGlobal('document', w.doc);
    vi.stubGlobal('location', { pathname: '/post/x' } as unknown as Location);
    vi.stubGlobal('navigator', { doNotTrack: '1' } as unknown as Navigator);
    vi.stubGlobal('sessionStorage', {
      getItem: () => null,
      setItem: () => {},
    });
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.stubGlobal('PerformanceObserver', undefined);
    w.win.op = (...args: unknown[]) => void w.events.push(args as unknown as Ev);
    mockNow(w);

    const cleanup = initEngagement({ site: 'lifelog' });
    expect(w.listeners).toHaveLength(0);
    expect(w.ioCallback).toBeNull();
    expect(w.poCallback).toBeNull();
    expect(() => cleanup()).not.toThrow();
  });

  it('sem window retorna no-op', () => {
    vi.stubGlobal('window', undefined);
    const cleanup = initEngagement({ site: 'lifelog' });
    expect(typeof cleanup).toBe('function');
    expect(() => cleanup()).not.toThrow();
  });

  it('sem IntersectionObserver nao quebra (pula secoes)', () => {
    const w = makeWorld();
    vi.stubGlobal('window', w.win);
    vi.stubGlobal('document', w.doc);
    vi.stubGlobal('location', { pathname: '/post/x' } as unknown as Location);
    vi.stubGlobal('navigator', {} as unknown as Navigator);
    vi.stubGlobal('sessionStorage', {
      getItem: () => null,
      setItem: () => {},
    });
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.stubGlobal('PerformanceObserver', w.fakePO as unknown);
    w.win.op = (...args: unknown[]) => void w.events.push(args as unknown as Ev);
    mockNow(w);

    const cleanup = initEngagement({
      site: 'lifelog',
      trackClicks: false,
      trackVitals: false,
      trackErrors: false,
    });
    expect(w.ioCallback).toBeNull();
    expect(w.listeners.some((l) => l.type === 'scroll')).toBe(true);
    expect(() => cleanup()).not.toThrow();
  });
});
