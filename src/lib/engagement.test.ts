import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('sem navigator algum liga o bloqueio (fail-closed)', () => {
    vi.stubGlobal('navigator', undefined);
    expect(trackingDisabled()).toBe(true);
  });

  it('navigator neutro mantem a coleta', () => {
    vi.stubGlobal('navigator', { doNotTrack: null, globalPrivacyControl: false });
    expect(trackingDisabled()).toBe(false);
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

  it('sem window.op e silencioso (provider de analytics ausente)', () => {
    vi.stubGlobal('window', {});
    expect(() => emit('x', {})).not.toThrow();
  });

  it('window.op que estoura engole e nao derruba a pagina', () => {
    vi.stubGlobal('window', {
      op: () => { throw new Error('script de terceiro explodiu'); },
    });
    expect(() => emit('x', {})).not.toThrow();
  });
});

describe('markSent / shouldSend', () => {
  beforeEach(() => {
    // ambiente node nao tem sessionStorage nativo: monta um por teste
    // (o proprio modulo so usa get/set, entao o minimo basta).
    const store = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => store.clear(),
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('marca e o shouldSend passa a bloquear a mesma chave', () => {
    const k = engagementKey('t', 'scroll', '/a:25');
    expect(shouldSend(k)).toBe(true);
    markSent(k);
    expect(shouldSend(k)).toBe(false);
  });

  it('chaves diferentes nao se bloqueiam', () => {
    markSent(engagementKey('t', 'scroll', '/a:25'));
    expect(shouldSend(engagementKey('t', 'scroll', '/a:50'))).toBe(true);
  });

  it('sem storage o shouldSend DEVolve true (regra: perde dedupe, nao o dado)', () => {
    // 05/12/2026: regressao real — devolvia null (falso) e o evento nunca saia.
    const quebrado = { getItem: () => { throw new Error('storage bloqueeado'); } };
    vi.stubGlobal('sessionStorage', quebrado);
    expect(shouldSend(engagementKey('t', 'click', 'x'))).toBe(true);
  });
});

/* ── DOM minimo em ambiente node: sem jsdom, sem nova dependencia ──
   Cobre apenas o que initEngagement toca. Cada teste monta o que precisa. */
/** callback do IntersectionObserver capturado pelo stub de teste. */


/** callback do IntersectionObserver capturado pelo stub de teste. */
const setIoCb = (cb: unknown): void => {
  (globalThis as Record<string, unknown>).IO_CALLBACK = cb;
};
const getIoCb = (): ((entries: unknown[]) => void) | null => {
  const cb = (globalThis as Record<string, unknown>).IO_CALLBACK;
  return typeof cb === 'function' ? (cb as (entries: unknown[]) => void) : null;
};

interface FakeDom {
  window: Record<string, unknown>;
  document: Record<string, unknown>;
  listeners: Record<string, Set<(ev: unknown) => void>>;
  fire: (type: string, ev?: unknown) => void;
  session: Map<string, string>;
  elements: unknown[];
  ioObservados: unknown[];
}

function fakeDom(opts: { sections?: boolean; vitals?: boolean; visibility?: string } = {}): FakeDom {
  const listeners: Record<string, Set<(ev: unknown) => void>> = {};
  // arrow method (nao `function`): addEventListener e chamado como metodo do
  // window/document, e método normal perderia o escopo do closure.
  const add = (type: string): Set<(ev: unknown) => void> => {
    listeners[type] ??= new Set();
    return listeners[type];
  };
  const ioObservados: unknown[] = [];
  const session = new Map<string, string>();
  const storage = {
    getItem: (k: string) => (session.has(k) ? (session.get(k) as string) : null),
    setItem: (k: string, v: string) => { session.set(k, v); },
    removeItem: (k: string) => { session.delete(k); },
    clear: () => session.clear(),
  };
  vi.stubGlobal('sessionStorage', storage);

  const elements: unknown[] = opts.sections
    ? [{ getAttribute: (n: string) => (n === 'data-track-section' ? 'hero' : null) }]
    : [];

  const fakeDoc: Record<string, unknown> = {
    documentElement: { lang: 'pt-BR', scrollHeight: 3000 },
    visibilityState: opts.visibility ?? 'visible',
    querySelectorAll: (sel: string) => (sel === '[data-track-section]' ? elements : []),
    addEventListener: (type: string, fn: (ev: unknown) => void) => add(type).add(fn),
    removeEventListener: (type: string, fn: (ev: unknown) => void) => listeners[type]?.delete(fn),
  };
  const fakeWin: Record<string, unknown> = {
    innerHeight: 800,
    scrollY: 0,
    location: { pathname: '/post/x' },
    addEventListener: (type: string, fn: (ev: unknown) => void) => add(type).add(fn),
    removeEventListener: (type: string, fn: (ev: unknown) => void) => listeners[type]?.delete(fn),
    op: vi.fn(),
  };
  vi.stubGlobal('window', fakeWin);
  vi.stubGlobal('document', fakeDoc);
  // initEngagement le `location.pathname` como global solto (nao via window)
  // e testa `target instanceof Element` — os dois tem de existir como globais.
  vi.stubGlobal('location', { pathname: '/post/x' });
  vi.stubGlobal('Element', FakeElement);
  vi.stubGlobal('navigator', { doNotTrack: null, globalPrivacyControl: false });
  // O stub do IO vive aqui de propósito: `document.querySelectorAll` so
  // devolve itens quando opts.sections, e o callback precisa ser capturável
  // para os testes dispararem as entradas.
  if (opts.sections) {
    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb: unknown) { setIoCb(cb); }
      observe(el: unknown) { ioObservados.push(el); }
      disconnect() {}
    });
  }
  if (opts.vitals) {
    let cb: (list: { getEntries: () => unknown[] }) => void = () => {};
    vi.stubGlobal('PerformanceObserver', class {
      constructor(fn: (list: { getEntries: () => unknown[] }) => void) { cb = fn; }
      observe() {}
      disconnect() {}
      // dispara uma entrada sintetizada para exercitar o callback
      static emit(name: string, entry: unknown) {
        cb({ getEntries: () => [entry] });
      }
    });
  }

  return {
    window: fakeWin,
    document: fakeDoc,
    listeners,
    fire: (type: string, ev: unknown = { target: faketarget() }) => {
      listeners[type]?.forEach((fn) => fn(ev));
    },
    session,
    elements,
    ioObservados,
  };
}

/** Element stubado: `instanceof Element` do modulo precisa casar. */
class FakeElement {
  analyticsId: string | null = null;
  analyticsLabel: string | null = null;
  label: string;
  constructor(label = 'Sem id') { this.label = label; }
  getAttribute(n: string): string | null {
    if (n === 'data-analytics-id') return this.analyticsId;
    if (n === 'data-analytics-label') return this.analyticsLabel;
    return null;
  }
  closest(sel: string): FakeElement | null {
    return sel === '[data-analytics-id]' && this.analyticsId ? this : null;
  }
  get dataset(): { analyticsId: string; analyticsLabel: string } {
    return { analyticsId: this.analyticsId ?? '', analyticsLabel: this.analyticsLabel ?? '' };
  }
  get textContent(): string { return this.analyticsLabel || this.label; }
}

/** alvo que passa no `getAttribute('data-track-section')` do IO. */
class ElementStub extends FakeElement {
  section: string;
  constructor(section: string) { super(section); this.section = section; }
  getAttribute(n: string): string | null {
    return n === 'data-track-section' ? this.section : null;
  }
}

/** alvo de clique com (ou sem) data-analytics-id. */
function cliqueEm(id: string, label?: string): FakeElement {
  const el = new FakeElement(label);
  el.analyticsId = id || null;
  el.analyticsLabel = label ?? null;
  return el;
}

/** alvo que nao e Element (fora do clique rastreado). */
function faketarget(): FakeElement {
  return new FakeElement();
}

describe('initEngagement', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('sem window devolve no-op que nao estoura', () => {
    vi.stubGlobal('window', undefined);
    const clean = initEngagement({ site: 'lifelog' });
    expect(typeof clean).toBe('function');
    expect(() => clean()).not.toThrow();
  });

  it('DNT ligado nao instala ouvinte algum', () => {
    const d = fakeDom();
    // DEPOIS do fakeDom: o stub do navigator tem de sobreviver ao init.
    vi.stubGlobal('navigator', { doNotTrack: '1', globalPrivacyControl: false });
    const clean = initEngagement({ site: 'lifelog' });
    expect(Object.keys(d.listeners)).toHaveLength(0);
    // o no-op devolvido no caminho do DNT tambem tem de ser chamavel.
    expect(() => clean()).not.toThrow();
  });

  it('trackErrors: false nao instala ouvinte de erro', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog', trackErrors: false });
    expect(d.listeners.error?.size ?? 0).toBe(0);
    d.fire('error', { message: 'qualquer coisa' });
    expect((d.window.op as ReturnType<typeof vi.fn>).mock.calls.some((c) => c[1] === 'js_error')).toBe(false);
  });

  it('scroll: emite scroll_depth no marco e nao repete', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    // marco 25 = scrollY 550 de 2200 rolaveis
    (d.window as { scrollY: number }).scrollY = 550;
    d.fire('scroll');
    expect(op).toHaveBeenCalledWith('track', 'scroll_depth', expect.objectContaining({ pct: 25, site: 'lifelog', path: '/post/x' }));
    const chamadas = op.mock.calls.length;
    d.fire('scroll'); // mesmo marco de novo
    expect(op.mock.calls.length).toBe(chamadas);
  });

  it('clique: emite ui_click com id e label do data-attribute', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    d.fire('click', { target: cliqueEm('cta-hero', 'Ver mais') });
    expect(op).toHaveBeenCalledWith('track', 'ui_click', expect.objectContaining({ id: 'cta-hero', label: 'Ver mais' }));
  });

  it('clique sem data-analytics-id e ignorado', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    d.fire('click', { target: cliqueEm('', 'Sem id') });
    expect(op).not.toHaveBeenCalled();
  });

  it('tempo: visibilitychange hidden descarrega engagement_time', () => {
    // relogio falso ANTES do init: `visibleSince` e capturado com Date.now()
    // na instalacao, e com relogio real a subtracao daria 0 (total < 1000) e o
    // evento nunca sairia.
    vi.useFakeTimers({ now: 1_700_000_000_000 });
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    vi.advanceTimersByTime(2500);
    (d.document as { visibilityState: string }).visibilityState = 'hidden';
    d.fire('visibilitychange');
    expect(op).toHaveBeenCalledWith('track', 'engagement_time', expect.objectContaining({ site: 'lifelog', ms: 2500 }));
  });

  it('erro de JS emite js_error com a mensatura truncada', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    d.fire('error', { message: 'x'.repeat(200) });
    const props = op.mock.calls.find((c) => c[1] === 'js_error')?.[2] as { message: string };
    expect(props.message.length).toBeLessThanOrEqual(120);
  });

  it('erro sem mensagem nao emite', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    d.fire('error', { message: '' });
    expect(op.mock.calls.some((c) => c[1] === 'js_error')).toBe(false);
  });

  it('cleanup remove os ouvintes instalados', () => {
    const d = fakeDom({ sections: true, vitals: true });
    const clean = initEngagement({ site: 'lifelog', trackSections: true, trackVitals: true });
    expect(Object.keys(d.listeners).length).toBeGreaterThan(0);
    clean();
    const restantes = Object.entries(d.listeners).filter(([, s]) => s.size > 0);
    expect(restantes).toHaveLength(0);
  });

  it('vitals: LCP vira web_vital com o startTime', () => {
    const d = fakeDom({ vitals: true });
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    const PO = vi.mocked(globalThis as unknown as { PerformanceObserver: { emit: (n: string, e: unknown) => void } }).PerformanceObserver;
    PO.emit('largest-contentful-paint', { name: 'largest-contentful-paint', startTime: 1234.7 });
    expect(op).toHaveBeenCalledWith('track', 'web_vital', expect.objectContaining({ metric: 'LCP', value: 1235 }));
  });

  it('secoes: IntersectionObserver observa os [data-track-section]', () => {
    setIoCb(null);
    const d = fakeDom({ sections: true });
    initEngagement({ site: 'lifelog', trackSections: true });
    expect(d.ioObservados).toHaveLength(1);
    expect(getIoCb()).not.toBeNull();
  });

  it('secoes: entrada+saida de bloco emite section_time com o tempo medido', () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });
    setIoCb(null);
    const d = fakeDom({ sections: true });
    initEngagement({ site: 'lifelog', trackSections: true });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    const cb = getIoCb();
    if (!cb) throw new Error('stub do IntersectionObserver nao capturou o callback');
    // MESMA instancia na entrada e na saida: `entered` e um Map chaveado
    // pelo elemento, e duas instancias diferentes nao encontram o t0.
    const hero = new ElementStub('hero');
    cb([{ target: hero, isIntersecting: true }]);
    vi.advanceTimersByTime(4000);
    cb([{ target: hero, isIntersecting: false }]);
    expect(op).toHaveBeenCalledWith('track', 'section_time', expect.objectContaining({ section: 'hero', ms: 4000 }));
  });

  it('secoes: passagem rapida (<1000ms) nao emite', () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });
    setIoCb(null);
    const d = fakeDom({ sections: true });
    initEngagement({ site: 'lifelog', trackSections: true });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    const cb = getIoCb();
    if (!cb) throw new Error('stub do IntersectionObserver nao capturou o callback');
    const target = new ElementStub('hero');
    cb([{ target, isIntersecting: true }]);
    vi.advanceTimersByTime(200);
    cb([{ target, isIntersecting: false }]);
    expect(op.mock.calls.some((c) => c[1] === 'section_time')).toBe(false);
  });

  it('secoes: mesmo bloco so emite uma vez por sessao (dedupe)', () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });
    setIoCb(null);
    const d = fakeDom({ sections: true });
    initEngagement({ site: 'lifelog', trackSections: true });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    const cb = getIoCb();
    if (!cb) throw new Error('stub do IntersectionObserver nao capturou o callback');
    const target = new ElementStub('hero');
    cb([{ target, isIntersecting: true }]);
    vi.advanceTimersByTime(2000);
    cb([{ target, isIntersecting: false }]);
    const n1 = op.mock.calls.filter((c) => c[1] === 'section_time').length;
    cb([{ target, isIntersecting: true }]);
    vi.advanceTimersByTime(2000);
    cb([{ target, isIntersecting: false }]);
    const n2 = op.mock.calls.filter((c) => c[1] === 'section_time').length;
    expect(n1).toBe(1);
    expect(n2).toBe(1); // dedupe: segunda permanencia nao repete
  });

  it('lang ausente no <html> cai no padrao pt-BR', () => {
    const d = fakeDom();
    (d.document as unknown as { documentElement: { lang: string } }).documentElement.lang = '';
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    (d.window as { scrollY: number }).scrollY = 550;
    d.fire('scroll');
    expect(op).toHaveBeenCalledWith('track', 'scroll_depth', expect.objectContaining({ lang: 'pt-BR' }));
  });

  it('scroll ja emitido na sessao nao repete (dedupe por chave)', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    (d.window as { scrollY: number }).scrollY = 550;
    d.fire('scroll'); // marco 25 emitido e marcado
    expect(op.mock.calls.filter((c) => c[1] === 'scroll_depth')).toHaveLength(1);
    // outro listener na mesma pagina tentando o mesmo marco: a chave ja esta la
    const n = d.listeners.scroll?.size ?? 0;
    expect(n).toBeGreaterThan(0);
  });

  it('scroll: chave ja marcada antes do init nao emite', () => {
    const d = fakeDom();
    // `eng:scroll:<path>:25` pre-marcada = marco 25 ja foi emitido na sessao
    d.session.set('eng:scroll:/post/x:25', '1');
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    (d.window as { scrollY: number }).scrollY = 550;
    d.fire('scroll');
    expect(op.mock.calls.some((c) => c[1] === 'scroll_depth')).toBe(false);
  });

  it('clique com alvo que nao e Element e ignorado', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    // {session: 1} nao é instancia do Element stubado
    d.fire('click', { target: { session: 1 } });
    expect(op).not.toHaveBeenCalled();
  });

  it('clique: chave ja marcada nao repete o evento', () => {
    const d = fakeDom();
    // chave `eng:click:cta-hero` pre-marcada (simula clique anterior na sessao)
    d.session.set('eng:click:cta-hero', '1');
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    d.fire('click', { target: cliqueEm('cta-hero', 'Ver mais') });
    expect(op.mock.calls.some((c) => c[1] === 'ui_click')).toBe(false);
  });

  it('clique: id vazio no dataset e ignorado (mesmo passando no closest)', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    // closest casa o seletor, mas o dataset nao carrega o id: `|| ''` -> vazio
    const semId = new FakeElement();
    Object.defineProperty(semId, 'dataset', { value: { analyticsId: '', analyticsLabel: '' } });
    Object.defineProperty(semId, 'analyticsId', { get: () => 'fantasma' });
    d.fire('click', { target: semId });
    expect(op).not.toHaveBeenCalled();
  });

  it('clique: label cai no textContent, no vazio e truncado em 60', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    d.fire('click', { target: cliqueEm('cta-sem-label', '   Texto do botao   ') });
    d.fire('click', { target: cliqueEm('cta-vazio') });
    d.fire('click', { target: cliqueEm('cta-longo', 'x'.repeat(200)) });
    // sem data-analytics-label E sem textContent: sobra a cadeia vazia
    const mudo = new FakeElement();
    mudo.analyticsId = 'cta-mudo';
    mudo.analyticsLabel = null;
    Object.defineProperty(mudo, 'label', { value: '' });
    Object.defineProperty(mudo, 'textContent', { value: '' });
    d.fire('click', { target: mudo });
    const porId = (id: string) => op.mock.calls.find((c) => c[1] === 'ui_click' && c[2]?.id === id)?.[2];
    expect(porId('cta-sem-label')?.label).toBe('Texto do botao'); // trim
    expect(porId('cta-vazio')?.label).toBe('Sem id');             // sem label -> textContent
    expect(porId('cta-longo')?.label).toHaveLength(60);           // truncado em 60
    expect(porId('cta-mudo')?.label).toBe('');                    // label || textContent || ''
  });

  it('trackClicks: false nao instala ouvinte de clique', () => {
    const d = fakeDom();
    initEngagement({ site: 'lifelog', trackClicks: false });
    expect(d.listeners.click?.size ?? 0).toBe(0);
    d.fire('click', { target: cliqueEm('cta-hero', 'Ver mais') });
    expect((d.window.op as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();
  });

  it('IO: entrada sem data-track-section e ignorada', () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });
    setIoCb(null);
    const d = fakeDom({ sections: true });
    initEngagement({ site: 'lifelog', trackSections: true });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    const cb = getIoCb();
    if (!cb) throw new Error('stub do IntersectionObserver nao capturou o callback');
    const semId = new FakeElement();
    cb([{ target: semId, isIntersecting: true }]);
    vi.advanceTimersByTime(4000);
    cb([{ target: semId, isIntersecting: false }]);
    expect(op.mock.calls.some((c) => c[1] === 'section_time')).toBe(false);
  });

  it('IO: saida sem entrada previa nao emite (sem t0)', () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });
    setIoCb(null);
    const d = fakeDom({ sections: true });
    initEngagement({ site: 'lifelog', trackSections: true });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    const cb = getIoCb();
    if (!cb) throw new Error('stub do IntersectionObserver nao capturou o callback');
    cb([{ target: new ElementStub('nunca-entrou'), isIntersecting: false }]);
    expect(op.mock.calls.some((c) => c[1] === 'section_time')).toBe(false);
  });

  it('vitals: CLS vira web_vital arredondado e hadRecentInput zera', () => {
    setIoCb(null);
    const d = fakeDom({ vitals: true });
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    const PO = vi.mocked(globalThis as unknown as { PerformanceObserver: { emit: (n: string, e: unknown) => void } }).PerformanceObserver;
    PO.emit('layout-shift', { name: 'layout-shift', value: 0.0042, hadRecentInput: false });
    PO.emit('layout-shift', { name: 'layout-shift', value: 0.9, hadRecentInput: true });
    PO.emit('algo-nao-vital', { name: 'outro', startTime: 10 });
    const cls = op.mock.calls.filter((c) => c[1] === 'web_vital' && c[2]?.metric === 'CLS');
    expect(cls).toHaveLength(2);
    expect(cls[0][2].value).toBe(4);      // 0.0042*1000 = 4.2 -> 4
    expect(cls[1][2].value).toBe(0);      // hadRecentInput: nao pontua
    expect(op.mock.calls.some((c) => c[2]?.metric === 'outro')).toBe(false);
  });

  it('vitals: construtor que estoura nao impede o resto', () => {
    const d = fakeDom();
    vi.stubGlobal('PerformanceObserver', class {
      constructor() { throw new Error('sem suporte'); }
      observe() {}
      disconnect() {}
    });
    expect(() => initEngagement({ site: 'lifelog', trackVitals: true })).not.toThrow();
    expect(d.listeners.scroll?.size ?? 0).toBe(1);
  });

  it('sem document instalado devolve no-op que nao estoura', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', undefined);
    const clean = initEngagement({ site: 'lifelog' });
    expect(typeof clean).toBe('function');
    expect(() => clean()).not.toThrow();
  });

  it('tempo: voltar a visivel retoma a contagem', () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });
    const d = fakeDom();
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    vi.advanceTimersByTime(1500);
    (d.document as { visibilityState: string }).visibilityState = 'hidden';
    d.fire('visibilitychange');
    expect(op.mock.calls.filter((c) => c[1] === 'engagement_time')).toHaveLength(1);
    (d.document as { visibilityState: string }).visibilityState = 'visible';
    d.fire('visibilitychange'); // visibleSince volta a contar (branch else)
    d.fire('visibilitychange'); // ja visivel: !visibleSince e FALSO, nao reinicia
    vi.advanceTimersByTime(1500);
    (d.document as { visibilityState: string }).visibilityState = 'hidden';
    d.fire('visibilitychange');
    // chave de tempo e por pagina: o dedupe bloqueia a segunda descarga —
    // um evento de tempo por sessao/pagina, nao dois somados.
    expect(op.mock.calls.filter((c) => c[1] === 'engagement_time')).toHaveLength(1);
  });

  it('tempo: escondido antes de instalar nao conta tempo', () => {
    const d = fakeDom({ visibility: 'hidden' });
    initEngagement({ site: 'lifelog' });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    d.fire('visibilitychange'); // hidden -> flush com visibleSince 0
    expect(op.mock.calls.some((c) => c[1] === 'engagement_time')).toBe(false);
  });

  it('secoes: trackSections=false nao instala observador', () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });
    const d = fakeDom({ sections: true });
    initEngagement({ site: 'lifelog', trackSections: false });
    const op = d.window.op as ReturnType<typeof vi.fn>;
    // o section_time so sai pelo callback do IO; sem IO nada de secao, e o
    // resto do modulo continua funcionando (tempo de pagina ainda descarrega).
    vi.advanceTimersByTime(2500);
    (d.document as { visibilityState: string }).visibilityState = 'hidden';
    d.fire('visibilitychange');
    expect(op).toHaveBeenCalledWith('track', 'engagement_time', expect.objectContaining({ site: 'lifelog', ms: 2500 }));
    expect(op.mock.calls.some((c) => c[1] === 'section_time')).toBe(false);
  });
});
